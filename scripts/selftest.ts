/**
 * Sanity checks for the pure detection math. Run with `npm run selftest`.
 *
 * This is not a substitute for pointing a real face at the camera, but it
 * catches sign errors and broken normalization, the kind of bug where a
 * detector reads 0 no matter what you do.
 */
import {
  EXPRESSION_SPANS,
  FACE,
  MEASURED_POINTS,
  computeFaceMetrics,
  hasSpans,
} from '../src/utils/landmarks';
import { computeHandMetrics } from '../src/utils/handLandmarks';
import { DetectorSuite } from '../src/detectors';
import { ReactionEngine } from '../src/engine/ReactionEngine';
import { DEFAULT_BASELINE } from '../src/engine/calibration';
import { DEFAULT_THRESHOLDS } from '../src/config/thresholds';
import { DETECTABLE, MANUAL_ONLY, REACTIONS, pickImage } from '../src/config/reactions';
import type { Blendshapes, Point } from '../src/types';

let failures = 0;
function check(label: string, condition: boolean, detail = ''): void {
  if (condition) {
    console.log(`  ok   ${label}`);
  } else {
    failures += 1;
    console.log(`  FAIL ${label} ${detail}`);
  }
}

/** Builds a fake 478-point face mesh with controllable mouth and brows. */
function fakeFace(opts: { mouthWidth?: number; mouthGap?: number; browLift?: number; tilt?: number } = {}): Point[] {
  const { mouthWidth = 0.1, mouthGap = 0.002, browLift = 0, tilt = 0 } = opts;
  const pts: Point[] = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5 }));
  const rad = (tilt * Math.PI) / 180;
  const place = (i: number, x: number, y: number) => {
    const dx = x - 0.5;
    const dy = y - 0.5;
    pts[i] = {
      x: 0.5 + dx * Math.cos(rad) - dy * Math.sin(rad),
      y: 0.5 + dx * Math.sin(rad) + dy * Math.cos(rad),
    };
  };

  place(33, 0.42, 0.44); place(263, 0.58, 0.44);      // outer eye corners
  place(133, 0.47, 0.44); place(362, 0.53, 0.44);     // inner eye corners
  place(159, 0.44, 0.432); place(145, 0.44, 0.452);   // left lid
  place(386, 0.56, 0.432); place(374, 0.56, 0.452);   // right lid
  place(105, 0.44, 0.412 - browLift);                 // brows
  place(334, 0.56, 0.412 - browLift);
  place(61, 0.5 - mouthWidth / 2, 0.58);              // mouth corners
  place(291, 0.5 + mouthWidth / 2, 0.58);
  place(13, 0.5, 0.58 - mouthGap / 2);                // inner lips
  place(14, 0.5, 0.58 + mouthGap / 2);
  place(0, 0.5, 0.5665 - mouthGap / 2);               // outer lips
  place(17, 0.5, 0.5935 + mouthGap / 2);
  place(1, 0.5, 0.52); place(152, 0.5, 0.66);         // nose, chin
  place(234, 0.36, 0.5); place(454, 0.64, 0.5);       // cheeks
  return pts;
}

/** Builds a fake hand with the index finger straight and the rest curled. */
function fakeHand(tipX: number, indexStraight: boolean): Point[] {
  const pts: Point[] = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.6 }));
  pts[0] = { x: 0.5, y: 0.7 };   // wrist
  pts[9] = { x: 0.5, y: 0.6 };   // middle MCP -> hand size 0.1
  pts[5] = { x: 0.47, y: 0.6 };  // index MCP
  pts[6] = { x: 0.47, y: 0.56 }; // index PIP
  pts[7] = { x: tipX, y: indexStraight ? 0.52 : 0.58 };
  pts[8] = { x: tipX, y: indexStraight ? 0.48 : 0.6 };
  for (const [mcp, pip, tip] of [[13, 14, 16], [17, 18, 20]] as const) {
    pts[mcp] = { x: 0.53, y: 0.6 };
    pts[pip] = { x: 0.53, y: 0.58 };
    pts[tip] = { x: 0.53, y: 0.62 };
  }
  pts[10] = { x: 0.5, y: 0.58 };
  pts[12] = { x: 0.5, y: 0.62 };
  return pts;
}

const ASPECT = 4 / 3;

/** A face sitting in the middle of the frame, for hand-to-head distance tests. */
const FACE_REF = { eyes: { x: 0.66, y: 0.44 }, mouth: { x: 0.66, y: 0.58 }, interocular: 0.21 };
const blend = (over: Blendshapes = {}): Blendshapes => over;

console.log('\nface metrics');
const neutral = computeFaceMetrics(fakeFace(), ASPECT)!;
check('metrics computed', neutral !== null);
check('mouth closed reads near zero', neutral.mouthOpen < 0.05, `got ${neutral.mouthOpen.toFixed(3)}`);

const scaledUp = computeFaceMetrics(
  fakeFace().map((p) => ({ x: 0.5 + (p.x - 0.5) * 1.6, y: 0.5 + (p.y - 0.5) * 1.6 })),
  ASPECT,
)!;
check(
  'measurements survive moving closer to the camera',
  Math.abs(scaledUp.mouthWidth - neutral.mouthWidth) < 0.02,
  `${neutral.mouthWidth.toFixed(3)} vs ${scaledUp.mouthWidth.toFixed(3)}`,
);

const tilted = computeFaceMetrics(fakeFace({ tilt: 12 }), ASPECT)!;
check('head tilt is measured', Math.abs(tilted.headTilt) > 8, `got ${tilted.headTilt.toFixed(1)}`);
check(
  'roll correction keeps brow height stable when tilting',
  Math.abs(tilted.browHeight - neutral.browHeight) < 0.02,
  `${neutral.browHeight.toFixed(3)} vs ${tilted.browHeight.toFixed(3)}`,
);

console.log('\nface detectors (geometry only, blendshapeWeight = 0)');
const suite = new DetectorSuite();
const geoTh = { ...DEFAULT_THRESHOLDS, blendshapeWeight: 0 };
const baseline = { ...DEFAULT_BASELINE, metrics: neutral };
const run = (pts: Point[]) =>
  suite.runFace({
    metrics: computeFaceMetrics(pts, ASPECT)!,
    blend: blend(),
    baseline,
    calibrated: true,
    th: geoTh,
  });

const restScores = Object.fromEntries(run(fakeFace()).map((r) => [r.name, r.score]));
check('neutral face fires nothing', run(fakeFace()).every((r) => !r.active), JSON.stringify(restScores));

const open = run(fakeFace({ mouthGap: 0.05 })).find((r) => r.name === 'mouthOpen')!;
check('open mouth triggers mouthOpen', open.active, `score ${open.score.toFixed(2)}`);

const pucker = run(fakeFace({ mouthWidth: 0.062 })).find((r) => r.name === 'lipPucker')!;
check('narrowed mouth triggers lipPucker', pucker.active, `score ${pucker.score.toFixed(2)}`);

const brow = run(fakeFace({ browLift: 0.012 })).find((r) => r.name === 'eyebrowRaise')!;
check('raised brows trigger eyebrowRaise', brow.active, `score ${brow.score.toFixed(2)}`);

const puckerWhileOpen = run(fakeFace({ mouthWidth: 0.062, mouthGap: 0.05 })).find(
  (r) => r.name === 'lipPucker',
)!;
check('open mouth suppresses lipPucker', !puckerWhileOpen.active, `score ${puckerWhileOpen.score.toFixed(2)}`);

// A turned head distorts every landmark distance, so every face detector is
// discounted as the head rotates away.
function turnedFace(shift: number): Point[] {
  const pts = fakeFace();
  pts[1] = { x: 0.5 + shift, y: 0.52 };  // nose swings towards one eye
  return pts;
}

const frontal = computeFaceMetrics(fakeFace(), ASPECT)!;
const turned = computeFaceMetrics(turnedFace(0.05), ASPECT)!;
check('facing the camera reads as frontal', frontal.frontalness > 0.9, `got ${frontal.frontalness.toFixed(2)}`);
check('a turned head lowers frontalness', turned.frontalness < 0.6, `got ${turned.frontalness.toFixed(2)}`);

// The gate every face detector is multiplied by, read off the first one.
const gateOf = (pts: Point[], baseline = DEFAULT_BASELINE, calibrated = false): number =>
  suite.runFace({
    metrics: computeFaceMetrics(pts, ASPECT)!,
    blend: blend(),
    baseline,
    calibrated,
    th: geoTh,
  })[0].debug!.frontalness;

check(
  'a turned head costs every face detector confidence',
  gateOf(turnedFace(0.05)) < gateOf(fakeFace()),
  `${gateOf(fakeFace()).toFixed(2)} -> ${gateOf(turnedFace(0.05)).toFixed(2)}`,
);

// Regression: frontalness used to be measured against a perfectly symmetric
// face looking down the lens. Nobody sits like that, so a user whose resting
// pose is slightly off-axis was permanently penalised. It has to be measured
// from THEIR calibrated neutral.
const offAxisBaseline = {
  ...DEFAULT_BASELINE,
  metrics: computeFaceMetrics(turnedFace(0.03), ASPECT)!,
};
const restingGate = gateOf(turnedFace(0.03), offAxisBaseline, true);
check(
  'an off-axis resting pose is not penalised once calibrated',
  restingGate > 0.99,
  `gate ${restingGate.toFixed(2)}`,
);
check(
  'turning away from the calibrated pose still costs confidence',
  gateOf(turnedFace(0.09), offAxisBaseline, true) < restingGate,
);

console.log('\nhand detectors');
let prev = null as ReturnType<typeof computeHandMetrics>;
const handAt = (x: number, straight = true, dt = 0.06) => {
  const m = computeHandMetrics(fakeHand(x, straight), ASPECT, prev, dt)!;
  prev = m;
  return m;
};
const pointing = handAt(0.47);
check('straight index reads as extended', pointing.indexExtended > 0.6, `got ${pointing.indexExtended.toFixed(2)}`);
const pointResult = suite.runHand({ hand: pointing, face: FACE_REF, th: geoTh, now: 0 }).find((r) => r.name === 'fingerPoint')!;
check('pointing gesture detected', pointResult.active, `score ${pointResult.score.toFixed(2)}`);

const curled = computeHandMetrics(fakeHand(0.47, false), ASPECT, null, 0.06)!;
check('curled index does not read as pointing', curled.indexExtended < 0.4, `got ${curled.indexExtended.toFixed(2)}`);

// Pinch poses: the OK sign is a thumb-index touch with the last three fingers
// open. The same touch with those fingers curled is a different gesture and
// must not score.
function pinchHand(othersOpen: boolean): Point[] {
  const pts: Point[] = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.6 }));
  pts[0] = { x: 0.5, y: 0.7 };
  pts[9] = { x: 0.5, y: 0.6 };
  pts[5] = { x: 0.47, y: 0.6 };
  pts[6] = { x: 0.47, y: 0.56 };
  pts[7] = { x: 0.465, y: 0.545 };
  pts[8] = { x: 0.46, y: 0.53 };   // index tip
  pts[2] = { x: 0.44, y: 0.66 };
  pts[3] = { x: 0.45, y: 0.6 };
  pts[4] = { x: 0.462, y: 0.535 }; // thumb tip, touching the index tip
  pts[10] = { x: 0.5, y: 0.56 };
  pts[11] = { x: 0.5, y: 0.54 };
  pts[12] = othersOpen ? { x: 0.5, y: 0.5 } : { x: 0.478, y: 0.545 };
  for (const [mcp, pip, tip] of [[13, 14, 16], [17, 18, 20]] as const) {
    pts[mcp] = { x: 0.53, y: 0.6 };
    pts[pip] = { x: 0.53, y: othersOpen ? 0.55 : 0.58 };
    pts[tip] = { x: 0.53, y: othersOpen ? 0.48 : 0.62 };
  }
  return pts;
}

// Open palm and thumbs up, checked against the poses that must NOT match them.
const openHand = computeHandMetrics(fakeHand(0.47, true), ASPECT, null, 0.06)!;
const openRes = suite.runHand({ hand: openHand, face: FACE_REF, th: geoTh, now: 0 });
check(
  'a pointing hand does not read as an open palm',
  !openRes.find((r) => r.name === 'openPalm')!.active,
  `score ${openRes.find((r) => r.name === 'openPalm')!.score.toFixed(2)}`,
);

const okHand = computeHandMetrics(pinchHand(true), ASPECT, null, 0.06)!;
const okRes = suite.runHand({ hand: okHand, face: FACE_REF, th: geoTh, now: 0 });
const okScore = okRes.find((r) => r.name === 'okSign')!;
check('OK pose triggers okSign', okScore.active, `score ${okScore.score.toFixed(2)}`);

const curledPinch = computeHandMetrics(pinchHand(false), ASPECT, null, 0.06)!;
const curledOk = suite
  .runHand({ hand: curledPinch, face: FACE_REF, th: geoTh, now: 0 })
  .find((r) => r.name === 'okSign')!;
check('the same pinch with curled fingers does not', !curledOk.active, `score ${curledOk.score.toFixed(2)}`);

// Phone hold: a closed hand next to the head. The same fist far away must not
// count, which is the whole point of measuring against the face.
function fistAt(x: number, y: number): Point[] {
  const pts: Point[] = Array.from({ length: 21 }, () => ({ x, y }));
  pts[0] = { x, y: y + 0.05 };
  pts[9] = { x, y };
  for (const f of [[5, 6, 8], [9, 10, 12], [13, 14, 16], [17, 18, 20]] as const) {
    pts[f[0]] = { x: x - 0.01, y };
    pts[f[1]] = { x: x - 0.01, y: y - 0.015 };
    pts[f[2]] = { x: x - 0.005, y: y + 0.02 };
  }
  return pts;
}

const nearHead = computeHandMetrics(fistAt(0.55, 0.5), ASPECT, null, 0.06)!;
const nearRes = suite
  .runHand({ hand: nearHead, face: FACE_REF, th: geoTh, now: 0 })
  .find((r) => r.name === 'phoneHold')!;
check('closed hand near the head triggers phoneHold', nearRes.active, `score ${nearRes.score.toFixed(2)}`);

const farAway = computeHandMetrics(fistAt(0.1, 0.9), ASPECT, null, 0.06)!;
const farRes = suite
  .runHand({ hand: farAway, face: FACE_REF, th: geoTh, now: 0 })
  .find((r) => r.name === 'phoneHold')!;
check('same fist far from the head does not', !farRes.active, `score ${farRes.score.toFixed(2)}`);

console.log('\nreaction engine');
const engine = new ReactionEngine();
const smileHit = [{ name: 'smile' as const, active: true, score: 0.8 }];
let state = engine.update(smileHit, 0, DEFAULT_THRESHOLDS);
check('one frame is not enough to switch', state.name === 'neutral');
for (let i = 1; i <= DEFAULT_THRESHOLDS.detectionFrames; i += 1) {
  state = engine.update(smileHit, i * 16, DEFAULT_THRESHOLDS);
}
check('switches after the required frames', state.name === 'smile', `got ${state.name}`);

const startedAt = state.startedAt;
state = engine.update(smileHit, 400, DEFAULT_THRESHOLDS);
check('holding the same face does not restart the animation', state.startedAt === startedAt);

// Higher priority interrupts immediately; lower priority must wait out holdMs.
const okHit = [{ name: 'okSign' as const, active: true, score: 0.9 }];
for (let i = 0; i < DEFAULT_THRESHOLDS.detectionFrames; i += 1) {
  state = engine.update(okHit, 900 + i * 16, DEFAULT_THRESHOLDS);
}
check('a gesture interrupts a smile mid-hold', state.name === 'okSign', `got ${state.name}`);

const engine2 = new ReactionEngine();
for (let i = 0; i < 20; i += 1) engine2.update(okHit, i * 16, DEFAULT_THRESHOLDS);
const before = engine2.state.name;
for (let i = 0; i < 20; i += 1) engine2.update(smileHit, 400 + i * 16, DEFAULT_THRESHOLDS);
check('a smile cannot interrupt a fresh gesture', before === 'okSign' && engine2.state.name === 'okSign');

// Regression: winner selection used to be priority-first, and because every
// reaction has a distinct priority the score was never consulted. A detector
// scraping over its threshold beat a confident one every time, which is what
// made the app look like it was guessing.
const weakScrunch = { name: 'faceScrunch' as const, active: true, score: 0.46 };
const strongSmile = { name: 'smile' as const, active: true, score: 0.95 };
const engine3 = new ReactionEngine();
for (let i = 0; i < 20; i += 1) engine3.update([weakScrunch, strongSmile], i * 16, DEFAULT_THRESHOLDS);
check(
  'a confident smile beats a scrunch scraping its threshold',
  engine3.state.name === 'smile',
  `got ${engine3.state.name}`,
);

// The flip side: when two are equally confident, priority still decides.
const engine4 = new ReactionEngine();
const tiedScrunch = { name: 'faceScrunch' as const, active: true, score: 0.95 };
const tiedSmile = { name: 'smile' as const, active: true, score: 0.95 };
for (let i = 0; i < 20; i += 1) engine4.update([tiedSmile, tiedScrunch], i * 16, DEFAULT_THRESHOLDS);
check(
  'priority still settles a tie between equally confident detectors',
  engine4.state.name === 'faceScrunch',
  `got ${engine4.state.name}`,
);

console.log('\nbroken baselines');

// Regression, and the worst bug this project has had. A calibration saved by
// an older build has no yawRatio, reading it gives undefined, the subtraction
// gives NaN, and NaN quietly answers false to every threshold. The app kept
// tracking the face, kept drawing the mesh, and detected nothing at all.
const staleBaseline = {
  ...DEFAULT_BASELINE,
  metrics: { ...neutral, yawRatio: undefined as unknown as number },
};
const staleResults = suite.runFace({
  metrics: computeFaceMetrics(fakeFace({ mouthGap: 0.05 }), ASPECT)!,
  blend: blend(),
  baseline: staleBaseline,
  calibrated: true,
  th: geoTh,
});
check(
  'a baseline missing a newer field never produces NaN',
  staleResults.every((r) => Number.isFinite(r.score)),
  staleResults.filter((r) => !Number.isFinite(r.score)).map((r) => r.name).join(', '),
);
check(
  'an open mouth still fires on a baseline from an older build',
  staleResults.find((r) => r.name === 'mouthOpen')!.active,
);

// Same guarantee for every detector against a wholly empty baseline.
const emptyBaseline = { ...DEFAULT_BASELINE, metrics: {} as never };
check(
  'an empty baseline cannot produce a broken score either',
  suite
    .runFace({
      metrics: computeFaceMetrics(fakeFace(), ASPECT)!,
      blend: blend(),
      baseline: emptyBaseline,
      calibrated: false,
      th: geoTh,
    })
    .every((r) => Number.isFinite(r.score)),
);

console.log('\nlandmark definitions');

// The point of EXPRESSION_SPANS: what the overlay draws and what the detectors
// measure are the same list. These checks are what stop the two drifting apart
// again, which is how the mouth contour ended up without the two landmarks
// that define whether the mouth is open.
const measured = new Set<number>(Object.values(FACE));
check(
  'every drawn span is built from a measured landmark',
  Object.values(EXPRESSION_SPANS).every((spans) => spans.every((pair) => pair.every((i) => measured.has(i)))),
);
check(
  'MEASURED_POINTS covers every landmark FACE names',
  MEASURED_POINTS.length === measured.size && MEASURED_POINTS.every((i) => measured.has(i)),
);
check(
  'every spanned expression is a real detectable expression',
  Object.keys(EXPRESSION_SPANS).every((name) => DETECTABLE.includes(name as never)),
  Object.keys(EXPRESSION_SPANS).filter((n) => !DETECTABLE.includes(n as never)).join(', '),
);
check(
  'every face expression has spans to highlight',
  ['lipPucker', 'mouthOpen', 'smile', 'eyebrowRaise', 'faceScrunch'].every((n) => hasSpans(n)),
);
check('a hand gesture has no face spans', !hasSpans('thumbsUp') && !hasSpans('okSign'));

console.log('\nreaction config');

// Every reaction needs at least one photo, or it renders a placeholder.
check(
  'every reaction has at least one photo',
  Object.values(REACTIONS).every((r) => r.images.length > 0),
);

// Two reactions sharing a key means one of them silently never fires. The
// app's own shortcuts are bound first, so a clash there costs a photo too.
const appShortcuts = ['d', 'c', 'm', 'r', 'f', 't', 'g'];
const testKeys = Object.values(REACTIONS).map((r) => r.testKey);
check('no two reactions share a test key', new Set(testKeys).size === testKeys.length);
check(
  'no reaction key collides with an app shortcut',
  testKeys.every((k) => !appShortcuts.includes(k)),
  testKeys.filter((k) => appShortcuts.includes(k)).join(', '),
);

// Regression: manual-only photos have no detector, so their key is their only
// route to the screen. They were previously bound only inside test mode, which
// made them unreachable in normal use.
check('manual-only reactions exist and are keyed', MANUAL_ONLY.length > 0
  && MANUAL_ONLY.every((n) => REACTIONS[n].testKey.length === 1));
check(
  'manual-only reactions are excluded from detector scoring',
  MANUAL_ONLY.every((n) => !DETECTABLE.includes(n)),
);

// Regression: fingertip speed is per second, so the same travel measured over
// twice the interval has to read as half the speed. The hook used to pass the
// face loop's delta for a hand that samples at half that rate.
const vFast = computeHandMetrics(fakeHand(0.52, true), ASPECT,
  computeHandMetrics(fakeHand(0.47, true), ASPECT, null, 0.06), 0.06)!;
const vSlow = computeHandMetrics(fakeHand(0.52, true), ASPECT,
  computeHandMetrics(fakeHand(0.47, true), ASPECT, null, 0.12), 0.12)!;
check(
  'the same movement over twice the time reads as half the speed',
  Math.abs(vFast.velocity - vSlow.velocity * 2) < 0.01,
  `${vFast.velocity.toFixed(2)} vs ${vSlow.velocity.toFixed(2)}`,
);

// Regression: a two-photo pool repeated half the time, which reads as the app
// being stuck rather than as chance.
const twoPhotoPool = (Object.values(REACTIONS).find((r) => r.images.length === 2) ?? null)?.name;
if (twoPhotoPool) {
  let repeats = 0;
  let previous: number | undefined;
  for (let t = 0; t < 200; t += 1) {
    const picked = pickImage(twoPhotoPool, t * 731 + 17, previous);
    if (picked.index === previous) repeats += 1;
    previous = picked.index;
  }
  check('a pool never shows the same photo twice in a row', repeats === 0, `${repeats} repeats in 200 triggers`);
}

check(
  'a one-photo pool still returns its photo',
  pickImage('alikoc', 12345, 0).order.length === 1,
);

check(
  'the chosen photo is first in the returned order',
  Object.values(REACTIONS).every((r) => {
    const picked = pickImage(r.name, 98765);
    return picked.order[0] === r.images[picked.index];
  }),
);

if (failures === 0) console.log('\nall checks passed\n');
else throw new Error(`${failures} check(s) failed`);
