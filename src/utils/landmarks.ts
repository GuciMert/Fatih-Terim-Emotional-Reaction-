import type { Blendshapes, FaceMetrics, FaceReference, Point } from '../types';
import { angleDeg, dist, midpoint, ratio } from './geometry';

/**
 * MediaPipe Face Mesh landmark indices we actually use.
 *
 * The mesh has 478 points. Naming follows the mesh's own convention, which is
 * anatomical: LEFT is the subject's left, so it appears on the RIGHT of an
 * un-mirrored camera image. For our purposes the sides only matter for
 * asymmetry, so a flipped convention would not change any result.
 */
export const FACE = {
  // Eyes: outer/inner corners are the most stable points on the whole mesh,
  // which is why the distance between them is our unit of measurement.
  eyeLeftOuter: 33,
  eyeLeftInner: 133,
  eyeLeftTop: 159,
  eyeLeftBottom: 145,
  eyeRightOuter: 263,
  eyeRightInner: 362,
  eyeRightTop: 386,
  eyeRightBottom: 374,

  // Middle of each eyebrow arch.
  browLeft: 105,
  browRight: 334,

  // Mouth. 13/14 are the INNER lip edges, so the gap between them is zero when
  // the lips touch, which makes "is the mouth open" trivial. 0/17 are the outer
  // edges, so 0-13 and 14-17 give lip thickness, which drops when you press or
  // purse your lips.
  mouthLeft: 61,
  mouthRight: 291,
  lipUpperInner: 13,
  lipLowerInner: 14,
  lipUpperOuter: 0,
  lipLowerOuter: 17,

  noseTip: 1,
  chin: 152,
  faceLeft: 234,
  faceRight: 454,
} as const;

/**
 * Which spans each expression is built from. One source of truth, used by both
 * the detectors and the overlay.
 *
 * A span is a pair of landmarks whose distance means something: [lipUpperInner,
 * lipLowerInner] is the mouth gap, [browLeft, eyeLeftTop] is brow height. These
 * are the actual quantities computeFaceMetrics divides and compares, so drawing
 * them is drawing the measurement rather than an illustration of it.
 *
 * The overlay used to have its own hand-written contour rings instead. They
 * looked right but were a different set of points: the mouth ring never
 * included 13 and 14, the two landmarks that define whether your mouth is open
 * at all. You could watch the drawing and still not be looking at the number.
 */
export const EXPRESSION_SPANS = {
  lipPucker: [
    [FACE.mouthLeft, FACE.mouthRight],
    [FACE.lipUpperOuter, FACE.lipUpperInner],
    [FACE.lipLowerInner, FACE.lipLowerOuter],
  ],
  mouthOpen: [
    [FACE.lipUpperInner, FACE.lipLowerInner],
    [FACE.noseTip, FACE.chin],
  ],
  smile: [
    [FACE.mouthLeft, FACE.mouthRight],
    [FACE.mouthLeft, FACE.lipUpperInner],
    [FACE.mouthRight, FACE.lipUpperInner],
  ],
  eyebrowRaise: [
    [FACE.browLeft, FACE.eyeLeftTop],
    [FACE.browRight, FACE.eyeRightTop],
  ],
  faceScrunch: [
    [FACE.browLeft, FACE.eyeLeftTop],
    [FACE.browRight, FACE.eyeRightTop],
    [FACE.eyeLeftTop, FACE.eyeLeftBottom],
    [FACE.eyeRightTop, FACE.eyeRightBottom],
    [FACE.lipUpperOuter, FACE.lipUpperInner],
    [FACE.lipLowerInner, FACE.lipLowerOuter],
  ],
} as const satisfies Record<string, ReadonlyArray<readonly [number, number]>>;

/** Expressions the overlay can highlight. Hand gestures have no face spans. */
export type SpannedExpression = keyof typeof EXPRESSION_SPANS;

export const hasSpans = (name: string): name is SpannedExpression =>
  name in EXPRESSION_SPANS;

/**
 * The eye-corner span, drawn separately because it is the unit every other
 * measurement is divided by rather than an expression of its own.
 */
export const UNIT_SPAN: readonly [number, number] = [FACE.eyeLeftOuter, FACE.eyeRightOuter];

/** Every landmark any detector measures, deduplicated. */
export const MEASURED_POINTS: readonly number[] = [...new Set(Object.values(FACE))];

/**
 * Normalized landmarks are 0..1 across the frame in BOTH axes, but the frame is
 * not square. On a 640x480 feed one x-unit is 1.33 y-units, so raw distances
 * come out stretched. Scaling x by the aspect ratio puts both axes in the same
 * unit before we measure anything.
 */
function toSquare(p: Point, aspect: number): Point {
  return { x: p.x * aspect, y: p.y };
}

/** Rotates a point around `origin` by `deg`. */
function rotate(p: Point, origin: Point, deg: number): Point {
  const rad = (deg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const dx = p.x - origin.x;
  const dy = p.y - origin.y;
  return { x: origin.x + dx * cos - dy * sin, y: origin.y + dx * sin + dy * cos };
}

/**
 * Turns a raw face mesh into the handful of numbers the detectors care about.
 *
 * Two corrections happen before measuring:
 *   1. aspect correction (see toSquare)
 *   2. roll correction: the face is rotated upright on the eye line, so that
 *      tilting your head does not fake a raised eyebrow or a lopsided smile.
 * Then every distance is divided by the interocular distance, which is what
 * makes the app work at any distance from the camera.
 */
export function computeFaceMetrics(raw: Point[], aspect: number): FaceMetrics | null {
  if (!raw || raw.length < 468) return null;

  const at = (i: number): Point => toSquare(raw[i], aspect);

  const eyeL = at(FACE.eyeLeftOuter);
  const eyeR = at(FACE.eyeRightOuter);
  const interocular = dist(eyeL, eyeR);
  if (interocular < 1e-5) return null;

  // Head roll, in degrees. Straight-on face gives ~0.
  const headTilt = angleDeg(eyeL, eyeR);
  const pivot = midpoint(eyeL, eyeR);
  const p = (i: number): Point => rotate(at(i), pivot, -headTilt);

  const mouthL = p(FACE.mouthLeft);
  const mouthR = p(FACE.mouthRight);
  const lipUpIn = p(FACE.lipUpperInner);
  const lipLowIn = p(FACE.lipLowerInner);
  const lipUpOut = p(FACE.lipUpperOuter);
  const lipLowOut = p(FACE.lipLowerOuter);

  const mouthWidthRaw = dist(mouthL, mouthR);
  const mouthCentre = midpoint(lipUpIn, lipLowIn);

  // Head turn, measured without needing the model's pose matrix: when you look
  // to one side, the nose swings towards that eye and away from the other. The
  // difference between the two nose-to-eye distances is near zero head-on and
  // grows steadily as you turn.
  //
  // This matters because a turned head quietly breaks the asymmetry
  // measurements. One brow moves closer to the camera than the other, one eye
  // foreshortens, and the skeptical detector reads all of that as a raised
  // eyebrow. Rather than try to correct for it, detectors scale their own
  // confidence down as frontalness drops. Trusting a measurement less is more
  // honest than pretending we can undo a 3D rotation from 2D points.
  const nose = at(FACE.noseTip);
  const yawRatio = (dist(nose, eyeL) - dist(nose, eyeR)) / interocular;
  const frontalness = 1 - Math.min(1, Math.abs(yawRatio) / 0.45);

  const browL = dist(p(FACE.browLeft), p(FACE.eyeLeftTop));
  const browR = dist(p(FACE.browRight), p(FACE.eyeRightTop));
  const eyeOpenL = dist(p(FACE.eyeLeftTop), p(FACE.eyeLeftBottom));
  const eyeOpenR = dist(p(FACE.eyeRightTop), p(FACE.eyeRightBottom));

  return {
    faceWidth: dist(at(FACE.faceLeft), at(FACE.faceRight)),
    interocular,
    mouthWidth: mouthWidthRaw / interocular,
    // Divided by mouth width rather than interocular: this is the classic
    // mouth aspect ratio, and it stays put when you also widen your mouth.
    mouthOpen: ratio(dist(lipUpIn, lipLowIn), mouthWidthRaw),
    lipThickness: (dist(lipUpOut, lipUpIn) + dist(lipLowIn, lipLowOut)) / interocular,
    // Positive when the corners sit HIGHER than the middle of the mouth.
    // Screen y grows downwards, hence the subtraction order.
    cornerLift: (mouthCentre.y - (mouthL.y + mouthR.y) / 2) / interocular,
    browHeight: (browL + browR) / 2 / interocular,
    browAsymmetry: Math.abs(browL - browR) / interocular,
    eyeOpenness: (eyeOpenL + eyeOpenR) / 2 / interocular,
    eyeAsymmetry: Math.abs(eyeOpenL - eyeOpenR) / interocular,
    headTilt,
    yawRatio,
    frontalness,
    noseToChin: dist(p(FACE.noseTip), p(FACE.chin)) / interocular,
  };
}

/**
 * The few face points the hand detectors need, in aspect-corrected coordinates
 * but WITHOUT the roll correction.
 *
 * The hand metrics live in un-rotated frame space, so mixing in rotated face
 * points would compare two different coordinate systems and give nonsense
 * distances. This is why it is a separate function rather than part of
 * computeFaceMetrics.
 */
export function faceReference(raw: Point[], aspect: number): FaceReference | null {
  if (!raw || raw.length < 468) return null;
  const at = (i: number): Point => toSquare(raw[i], aspect);
  const eyeL = at(FACE.eyeLeftOuter);
  const eyeR = at(FACE.eyeRightOuter);
  const interocular = dist(eyeL, eyeR);
  if (interocular < 1e-5) return null;
  return {
    eyes: midpoint(eyeL, eyeR),
    mouth: midpoint(at(FACE.lipUpperInner), at(FACE.lipLowerInner)),
    interocular,
  };
}

/**
 * Flattens MediaPipe's blendshape categories into a plain lookup.
 *
 * Blendshapes are 52 ARKit-style scores (mouthPucker, jawOpen, browDownLeft)
 * derived from the same landmarks. Each one measures a single muscle
 * movement, so they are not an emotion classifier, and they hold up across
 * different face shapes far better than ratios I write by hand.
 */
export function toBlendshapes(categories: Array<{ categoryName: string; score: number }> | undefined): Blendshapes {
  const out: Blendshapes = {};
  if (!categories) return out;
  for (const c of categories) out[c.categoryName] = c.score;
  return out;
}

/** Reads a blendshape, returning 0 when the model did not provide it. */
export const bs = (b: Blendshapes, key: string): number => b[key] ?? 0;

/** Average of a left/right blendshape pair. */
export const bsPair = (b: Blendshapes, base: string): number =>
  (bs(b, `${base}Left`) + bs(b, `${base}Right`)) / 2;
