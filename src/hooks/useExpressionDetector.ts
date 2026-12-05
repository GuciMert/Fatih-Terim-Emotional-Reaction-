import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FaceLandmarker, HandLandmarker } from '@mediapipe/tasks-vision';
import type {
  Baseline,
  Blendshapes,
  DetectorResult,
  ExpressionName,
  FaceMetrics,
  FaceReference,
  HandMetrics,
  Point,
  ReactionState,
} from '../types';
import type { Thresholds } from '../config/thresholds';
import { DetectorSuite, emptyScores } from '../detectors';
import { ReactionEngine } from '../engine/ReactionEngine';
import {
  CALIBRATION_MS,
  Calibrator,
  DEFAULT_BASELINE,
  clearBaseline,
  loadBaseline,
  normalizeBlendshapes,
  saveBaseline,
} from '../engine/calibration';
import { computeFaceMetrics, faceReference, toBlendshapes } from '../utils/landmarks';
import { computeHandMetrics } from '../utils/handLandmarks';
import { EmaBank } from '../utils/smoothing';
import { clear, drawFace, drawHand, type OverlayMode } from '../utils/drawing';

/** Telemetry for the status bar and debug panel. Refreshed ~10x a second. */
export interface VisionState {
  faceDetected: boolean;
  handDetected: boolean;
  fps: number;
  metrics: FaceMetrics | null;
  hand: HandMetrics | null;
  scores: Record<ExpressionName, number>;
  detectorDebug: Record<string, number>;
  stability: number;
}

const EMPTY_VISION: VisionState = {
  faceDetected: false,
  handDetected: false,
  fps: 0,
  metrics: null,
  hand: null,
  scores: emptyScores(),
  detectorDebug: {},
  stability: 0,
};

interface Options {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  overlayRef: React.RefObject<HTMLCanvasElement | null>;
  faceLandmarker: React.RefObject<FaceLandmarker | null>;
  handLandmarker: React.RefObject<HandLandmarker | null>;
  thresholds: Thresholds;
  /** Webcam and face model both ready. */
  active: boolean;
  debug: boolean;
  overlayMode: OverlayMode;
}

/**
 * One requestAnimationFrame loop that reads the video, runs inference,
 * smooths, scores, and asks the engine what to show.
 *
 * Per-frame values live in refs. React state is written twice: when the
 * reaction changes, and on a 10Hz timer for the telemetry readouts. Setting
 * state 30 times a second re-rendered the whole tree and cost more than the
 * inference did.
 */
export function useExpressionDetector({
  videoRef,
  overlayRef,
  faceLandmarker,
  handLandmarker,
  thresholds,
  active,
  debug,
  overlayMode,
}: Options) {
  const [vision, setVision] = useState<VisionState>(EMPTY_VISION);
  const [reaction, setReaction] = useState<ReactionState>({
    name: 'neutral',
    score: 0,
    startedAt: 0,
    simulated: false,
  });
  const [baseline, setBaseline] = useState<Baseline | null>(() => loadBaseline());
  const [calibrating, setCalibrating] = useState(false);
  const [calibrationProgress, setCalibrationProgress] = useState(0);

  // --- Mutable per-frame state (never triggers a render) ---
  const suite = useMemo(() => new DetectorSuite(), []);
  const engine = useMemo(() => new ReactionEngine(), []);
  const calibrator = useMemo(() => new Calibrator(), []);
  const faceEma = useMemo(() => new EmaBank(thresholds.smoothingAlpha), []);
  const blendEma = useMemo(() => new EmaBank(thresholds.smoothingAlpha), []);
  const handEma = useMemo(() => new EmaBank(Math.min(1, thresholds.smoothingAlpha * 1.6)), []);

  const thresholdsRef = useRef(thresholds);
  const debugRef = useRef(debug);
  const overlayRef2 = useRef(overlayMode);
  const baselineRef = useRef<Baseline | null>(baseline);
  const latest = useRef<VisionState>(EMPTY_VISION);
  const prevHand = useRef<HandMetrics | null>(null);
  const lastVideoTime = useRef(-1);
  const lastFaceRun = useRef(0);
  const lastHandRun = useRef(0);
  const lastFrameAt = useRef(0);
  const fpsEma = useRef(0);
  const reactionRef = useRef<ReactionState>(reaction);

  useEffect(() => {
    thresholdsRef.current = thresholds;
    faceEma.setAlpha(thresholds.smoothingAlpha);
    blendEma.setAlpha(thresholds.smoothingAlpha);
    handEma.setAlpha(Math.min(1, thresholds.smoothingAlpha * 1.6));
  }, [thresholds, faceEma, blendEma, handEma]);

  useEffect(() => {
    overlayRef2.current = overlayMode;
  }, [overlayMode]);

  useEffect(() => {
    debugRef.current = debug;
    const canvas = overlayRef.current;
    if (!debug && canvas) {
      const ctx = canvas.getContext('2d');
      if (ctx) clear(ctx, canvas.width, canvas.height);
    }
  }, [debug, overlayRef]);

  useEffect(() => {
    baselineRef.current = baseline;
  }, [baseline]);

  // --- Public actions ---
  const startCalibration = useCallback(() => {
    calibrator.start(performance.now());
    setCalibrating(true);
    setCalibrationProgress(0);
  }, [calibrator]);

  const resetCalibration = useCallback(() => {
    calibrator.cancel();
    clearBaseline();
    setBaseline(null);
    setCalibrating(false);
    setCalibrationProgress(0);
  }, [calibrator]);

  const simulate = useCallback(
    (name: ExpressionName) => {
      const next = engine.simulate(name, performance.now(), thresholdsRef.current.holdMs);
      reactionRef.current = next;
      setReaction(next);
    },
    [engine],
  );

  const resetReaction = useCallback(() => {
    const next = engine.reset(performance.now());
    reactionRef.current = next;
    suite.reset();
    setReaction(next);
  }, [engine, suite]);

  // --- Telemetry publishing, decoupled from the inference rate ---
  useEffect(() => {
    const id = window.setInterval(() => setVision({ ...latest.current }), 100);
    return () => window.clearInterval(id);
  }, []);

  // --- The loop ---
  useEffect(() => {
    if (!active) return;
    let frame = 0;

    const tick = () => {
      frame = requestAnimationFrame(tick);

      const video = videoRef.current;
      const face = faceLandmarker.current;
      if (!video || !face || video.readyState < 2 || video.videoWidth === 0) return;

      const now = performance.now();
      const th = thresholdsRef.current;

      // The webcam pushes frames at its own rate; there is no point running
      // inference twice on the same one.
      if (video.currentTime === lastVideoTime.current) return;

      // The tolerance is what keeps this honest. A 30fps webcam delivers a
      // frame every 33.3ms and the gate asks for 33.3ms, so the smallest bit
      // of jitter pushed each frame just under the bar and the next one had
      // to wait for the frame after that. Target 30, measured 15.
      const faceInterval = (1000 / Math.max(th.faceFps, 1)) * 0.8;
      if (now - lastFaceRun.current < faceInterval) return;
      lastFaceRun.current = now;
      lastVideoTime.current = video.currentTime;

      const dt = lastFrameAt.current > 0 ? (now - lastFrameAt.current) / 1000 : 0;
      lastFrameAt.current = now;
      if (dt > 0) fpsEma.current = fpsEma.current * 0.85 + (1 / dt) * 0.15;

      const aspect = video.videoWidth / video.videoHeight;
      const results: DetectorResult[] = [];
      const detectorDebug: Record<string, number> = {};
      const scores = emptyScores();

      // ---------- FACE ----------
      let faceMetrics: FaceMetrics | null = null;
      let faceLandmarks: Point[] | null = null;
      let faceRef: FaceReference | null = null;

      const faceResult = face.detectForVideo(video, now);
      if (!faceResult.faceLandmarks?.length) {
        // Step out of frame and come back and the smoothing buffers would
        // otherwise blend your new face into wherever you left off, so the
        // first second back reads as a slow morph between two poses.
        faceEma.reset();
        blendEma.reset();
      }
      if (faceResult.faceLandmarks?.length) {
        faceLandmarks = faceResult.faceLandmarks[0] as Point[];
        // Un-rotated anchors for the hand detectors, which work in raw frame
        // space rather than the roll-corrected space computeFaceMetrics uses.
        faceRef = faceReference(faceLandmarks, aspect);
        const raw = computeFaceMetrics(faceLandmarks, aspect);
        if (raw) {
          faceMetrics = faceEma.smoothObject('face', raw);
          const rawBlend = toBlendshapes(faceResult.faceBlendshapes?.[0]?.categories);
          const blend: Blendshapes = blendEma.smoothObject('blend', rawBlend);

          // Calibration consumes the same smoothed values the detectors see.
          if (calibrator.isRunning) {
            const done = calibrator.push(faceMetrics, blend, now);
            setCalibrationProgress(calibrator.progress(now));
            if (done) {
              baselineRef.current = done;
              setBaseline(done);
              saveBaseline(done);
              setCalibrating(false);
              setCalibrationProgress(1);
            } else if (!calibrator.isRunning) {
              // Ran out of time without enough frames.
              setCalibrating(false);
            }
          }

          const base = baselineRef.current ?? DEFAULT_BASELINE;
          const adjusted = baselineRef.current
            ? normalizeBlendshapes(blend, base.blend)
            : blend;

          for (const r of suite.runFace({
            metrics: faceMetrics,
            blend: adjusted,
            baseline: base,
            calibrated: baselineRef.current !== null,
            th,
          })) {
            results.push(r);
            scores[r.name] = r.score;
            if (r.debug) for (const [k, v] of Object.entries(r.debug)) detectorDebug[`${r.name}.${k}`] = v;
          }
        }
      }

      // ---------- HAND ----------
      const hand = handLandmarker.current;
      let handMetrics: HandMetrics | null = null;
      let handLandmarks: Point[] | null = null;
      const handInterval = 1000 / Math.max(th.handFps, 1);

      if (hand && now - lastHandRun.current >= handInterval) {
        // Hand inference runs at its own rate, so fingertip speed has to be
        // divided by the gap between HAND frames. Using the face loop's dt
        // overstated it by the ratio of the two rates. At the default 30/15
        // split, every wag looked twice as fast as it was.
        const handDt = lastHandRun.current > 0 ? (now - lastHandRun.current) / 1000 : 0;
        lastHandRun.current = now;
        const handResult = hand.detectForVideo(video, now);
        if (handResult.landmarks?.length) {
          handLandmarks = handResult.landmarks[0] as Point[];
          const raw = computeHandMetrics(handLandmarks, aspect, prevHand.current, handDt);
          if (raw) {
            handMetrics = {
              ...raw,
              indexExtended: handEma.push('indexExtended', raw.indexExtended),
              middleFolded: handEma.push('middleFolded', raw.middleFolded),
              ringFolded: handEma.push('ringFolded', raw.ringFolded),
              pinkyFolded: handEma.push('pinkyFolded', raw.pinkyFolded),
              indexTip: {
                x: handEma.push('tipX', raw.indexTip.x),
                y: handEma.push('tipY', raw.indexTip.y),
              },
            };
            prevHand.current = handMetrics;
            for (const r of suite.runHand({ hand: handMetrics, face: faceRef, th, now })) {
              results.push(r);
              scores[r.name] = r.score;
              if (r.debug) for (const [k, v] of Object.entries(r.debug)) detectorDebug[`${r.name}.${k}`] = v;
            }
          }
        } else {
          prevHand.current = null;
          handEma.reset();
          for (const r of suite.handLost()) {
            results.push(r);
            scores[r.name] = r.score;
          }
        }
      } else if (prevHand.current) {
        // Between hand inference runs, keep the last gesture scores alive so
        // the engine's stability counter is not reset by the FPS mismatch.
        for (const name of [
          'fingerPoint', 'okSign', 'phoneHold', 'thumbsUp', 'openPalm',
        ] as const) {
          scores[name] = latest.current.scores[name];
          results.push({ name, active: scores[name] >= (th[name] as number), score: scores[name] });
        }
        handMetrics = prevHand.current;
      }

      // ---------- DECIDE ----------
      const next = engine.update(results, now, th);
      if (next.name !== reactionRef.current.name || next.startedAt !== reactionRef.current.startedAt) {
        reactionRef.current = next;
        setReaction(next);
      }

      latest.current = {
        faceDetected: faceLandmarks !== null,
        handDetected: handLandmarks !== null,
        fps: fpsEma.current,
        metrics: faceMetrics,
        hand: handMetrics,
        scores,
        detectorDebug,
        stability: engine.stability,
      };

      // ---------- DRAW ----------
      const canvas = overlayRef.current;
      if (debugRef.current && canvas) {
        if (canvas.width !== video.videoWidth) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          clear(ctx, canvas.width, canvas.height);
          // next.name, not the leading candidate: the overlay should highlight
          // the expression whose photo you are actually looking at.
          if (faceLandmarks) {
            drawFace(ctx, faceLandmarks, canvas.width, canvas.height, overlayRef2.current, next.name);
          }
          if (handLandmarks) drawHand(ctx, handLandmarks, canvas.width, canvas.height);
        }
      }
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [active, videoRef, overlayRef, faceLandmarker, handLandmarker, suite, engine, calibrator, faceEma, blendEma, handEma]);

  return {
    vision,
    reaction,
    baseline,
    calibrating,
    calibrationProgress,
    calibrationMs: CALIBRATION_MS,
    startCalibration,
    resetCalibration,
    simulate,
    resetReaction,
  };
}
