import type { DetectorResult } from '../types';
import { clamp, ramp, weighted } from '../utils/geometry';
import { bsPair } from '../utils/landmarks';
import { mix, type FaceContext } from './context';

/**
 * Surat buruşturma, the "hocam memnun değil" face.
 *
 * No single landmark says "scrunched", so this is a weighted vote across five
 * muscle groups that contract together: brows down, eyes squinting, nose
 * wrinkling, cheeks rising, lips pressing flat. Brow drop carries the most
 * weight because it is the most reliable of the five.
 *
 * Being a fuzzy composite, this is the one most likely to flicker. Give it a
 * couple more stability frames if it misfires on you.
 */
export function detectFaceScrunch(ctx: FaceContext): DetectorResult {
  const { metrics, blend, baseline, th } = ctx;

  const browDown = bsPair(blend, 'browDown');
  const eyeSquint = bsPair(blend, 'eyeSquint');
  const noseSneer = bsPair(blend, 'noseSneer');
  const cheekSquint = bsPair(blend, 'cheekSquint');
  const mouthPress = bsPair(blend, 'mouthPress');

  const blendScore = weighted([
    [browDown, 0.3],
    [eyeSquint, 0.25],
    [noseSneer, 0.2],
    [cheekSquint, 0.15],
    [mouthPress, 0.1],
  ]);

  const browDrop = ramp(baseline.metrics.browHeight / Math.max(metrics.browHeight, 1e-6), 1.03, 1.28);
  const eyeClose = ramp(baseline.metrics.eyeOpenness / Math.max(metrics.eyeOpenness, 1e-6), 1.1, 1.9);
  const lipPress = ramp(baseline.metrics.lipThickness / Math.max(metrics.lipThickness, 1e-6), 1.04, 1.35);
  const geo = weighted([
    [browDrop, 0.4],
    [eyeClose, 0.35],
    [lipPress, 0.25],
  ]);

  const score = clamp(mix(blendScore, geo, th.blendshapeWeight));

  return {
    name: 'faceScrunch',
    active: score >= th.faceScrunch,
    score,
    debug: { browDown, eyeSquint, noseSneer, browDrop, eyeClose, lipPress },
  };
}
