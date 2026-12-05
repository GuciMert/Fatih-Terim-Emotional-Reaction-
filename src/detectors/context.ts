import type { Baseline, Blendshapes, FaceMetrics, FaceReference, HandMetrics } from '../types';
import type { Thresholds } from '../config/thresholds';

/** Everything a face detector is allowed to look at. */
export interface FaceContext {
  metrics: FaceMetrics;
  blend: Blendshapes;
  /** Never null. Falls back to generic neutral values until you calibrate. */
  baseline: Baseline;
  calibrated: boolean;
  th: Thresholds;
}

/** Everything a hand detector is allowed to look at. */
export interface HandContext {
  hand: HandMetrics;
  /**
   * Face anchors, when a face is visible in the same frame. Needed by the
   * gestures that care about where the hand is relative to the head, like
   * holding a phone up to your ear.
   */
  face: FaceReference | null;
  th: Thresholds;
  now: number;
}

/**
 * Blends the blendshape reading with our own geometry reading.
 * w = 1 trusts MediaPipe entirely, w = 0 trusts our landmark math entirely.
 */
export const mix = (blendScore: number, geoScore: number, w: number): number =>
  w * blendScore + (1 - w) * geoScore;

/**
 * How much the head is turned away from where it rests, as 1 (facing the
 * camera) down to 0 (turned too far to trust).
 *
 * The raw `frontalness` in FaceMetrics is measured against a perfectly
 * symmetric face looking down the lens, which nobody has and no webcam sits
 * at. A resting yaw of 0.05 is completely normal and used to cost the
 * skeptical detector a fifth of its score before the user did anything at all.
 * Measuring the turn from the calibrated neutral instead means "facing the
 * camera" means YOUR version of it.
 *
 * Without a calibration the stored baseline yaw is 0, so this falls back to the
 * old absolute behaviour.
 */
export function frontalnessFrom(ctx: FaceContext): number {
  // Both sides are guarded because a baseline restored from storage can be
  // missing a field a newer build expects. One undefined here used to turn
  // every face score into NaN, and NaN fails every threshold without ever
  // looking like a failure.
  const current = Number.isFinite(ctx.metrics.yawRatio) ? ctx.metrics.yawRatio : 0;
  const resting = Number.isFinite(ctx.baseline.metrics.yawRatio) ? ctx.baseline.metrics.yawRatio : 0;
  return 1 - Math.min(1, Math.abs(current - resting) / 0.45);
}
