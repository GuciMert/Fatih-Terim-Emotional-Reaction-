import type { DetectorResult } from '../types';
import { clamp, ramp, weighted } from '../utils/geometry';
import { bs } from '../utils/landmarks';
import { mix, type FaceContext } from './context';

/**
 * Ağız açma / bağırma.
 *
 * `metrics.mouthOpen` is the inner lip gap over the mouth width. Closed lips
 * give about 0.02, a relaxed "ah" 0.35, a full shout 0.7 and up. Dividing by
 * mouth width rather than face size stops a wide grin reading as an open
 * mouth.
 *
 * `jawOpen` is the matching blendshape. Jaw drop is also visible as the nose-to
 * -chin distance stretching, which is a useful cross-check because it survives
 * the lips being partly hidden by a hand or a microphone.
 */
export function detectMouthOpen(ctx: FaceContext): DetectorResult {
  const { metrics, blend, baseline, th } = ctx;

  const gap = ramp(metrics.mouthOpen - baseline.metrics.mouthOpen, 0.08, 0.55);
  const jawDrop = ramp(metrics.noseToChin / Math.max(baseline.metrics.noseToChin, 1e-6), 1.02, 1.22);
  const geo = weighted([
    [gap, 0.8],
    [jawDrop, 0.2],
  ]);

  const blendScore = bs(blend, 'jawOpen');
  const score = clamp(mix(blendScore, geo, th.blendshapeWeight));

  return {
    name: 'mouthOpen',
    active: score >= th.mouthOpen,
    score,
    debug: { gap, jawDrop, blendScore },
  };
}
