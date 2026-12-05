import type { DetectorResult } from '../types';
import { clamp, ramp, weighted } from '../utils/geometry';
import { bs } from '../utils/landmarks';
import { mix, type FaceContext } from './context';

/**
 * Dudak büzme.
 *
 * Geometry side: a pucker narrows the mouth, so `base / current - 1` is the
 * fraction it shrank against your calibrated width. The lips also roll
 * forward, which the mesh sees as thicker vermilion, and that backs it up.
 * Blendshape side: `mouthPucker`, with `mouthFunnel` as a weaker second vote.
 *
 * The open-mouth gate earns its place. A yawn narrows the mouth too, and
 * without it every shout came through as a pucker.
 */
export function detectLipPucker(ctx: FaceContext): DetectorResult {
  const { metrics, blend, baseline, th } = ctx;

  const shrink = baseline.metrics.mouthWidth / Math.max(metrics.mouthWidth, 1e-6) - 1;
  const narrow = ramp(shrink, 0.06, 0.42);
  const thicken = ramp(metrics.lipThickness / Math.max(baseline.metrics.lipThickness, 1e-6), 1.02, 1.4);
  const geo = weighted([
    [narrow, 0.75],
    [thicken, 0.25],
  ]);

  const blendScore = clamp(bs(blend, 'mouthPucker') * 0.85 + bs(blend, 'mouthFunnel') * 0.35);

  const openGate = 1 - ramp(metrics.mouthOpen, 0.22, 0.5);
  const score = clamp(mix(blendScore, geo, th.blendshapeWeight) * openGate);

  return {
    name: 'lipPucker',
    active: score >= th.lipPucker,
    score,
    debug: { narrow, thicken, blendScore, openGate },
  };
}
