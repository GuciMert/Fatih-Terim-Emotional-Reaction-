import type { DetectorResult } from '../types';
import { clamp, ramp, weighted } from '../utils/geometry';
import { bsPair } from '../utils/landmarks';
import { mix, type FaceContext } from './context';

/**
 * Gülümseme.
 *
 * The hard part is telling a smile from a mouth that is simply open, since both
 * stretch the lips. Two things separate them:
 *
 *  - corner LIFT: in a smile the corners rise above the middle of the mouth.
 *    An open mouth pulls them down. This is weighted highest.
 *  - corner SPREAD: the mouth gets wider, which a jaw drop does not do.
 *
 * `cornerLift` is already roll-corrected in computeFaceMetrics, so tilting your
 * head does not fake half a smile.
 */
export function detectSmile(ctx: FaceContext): DetectorResult {
  const { metrics, blend, baseline, th } = ctx;

  const widen = ramp(metrics.mouthWidth / Math.max(baseline.metrics.mouthWidth, 1e-6), 1.04, 1.28);
  const lift = ramp(metrics.cornerLift - baseline.metrics.cornerLift, 0.008, 0.075);
  const geo = weighted([
    [lift, 0.6],
    [widen, 0.4],
  ]);

  const blendScore = bsPair(blend, 'mouthSmile');
  const score = clamp(mix(blendScore, geo, th.blendshapeWeight));

  return {
    name: 'smile',
    active: score >= th.smile,
    score,
    debug: { lift, widen, blendScore },
  };
}
