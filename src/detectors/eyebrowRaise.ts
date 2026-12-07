import type { DetectorResult } from '../types';
import { clamp, ramp, weighted } from '../utils/geometry';
import { bs } from '../utils/landmarks';
import { mix, type FaceContext } from './context';

/**
 * Kaş kaldırma (şaşırma).
 *
 * Resting brow height runs anywhere from 0.15 to 0.28 interocular units
 * depending on the face, so an absolute threshold is useless. Only the
 * distance from your own calibrated neutral means anything.
 *
 * The symmetry gate keeps this off the skeptical expression: one brow up is
 * skepticism, both brows up is surprise.
 */
export function detectEyebrowRaise(ctx: FaceContext): DetectorResult {
  const { metrics, blend, baseline, th } = ctx;

  const geo = ramp(metrics.browHeight / Math.max(baseline.metrics.browHeight, 1e-6), 1.06, 1.34);

  const outerL = bs(blend, 'browOuterUpLeft');
  const outerR = bs(blend, 'browOuterUpRight');
  const blendScore = weighted([
    [bs(blend, 'browInnerUp'), 0.4],
    [outerL, 0.3],
    [outerR, 0.3],
  ]);

  const asymmetry = Math.abs(outerL - outerR);
  const symmetryGate = 1 - ramp(asymmetry, 0.22, 0.55);

  const score = clamp(mix(blendScore, geo, th.blendshapeWeight) * symmetryGate);

  return {
    name: 'eyebrowRaise',
    active: score >= th.eyebrowRaise,
    score,
    debug: { geo, blendScore, asymmetry, symmetryGate },
  };
}
