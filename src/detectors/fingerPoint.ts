import type { DetectorResult } from '../types';
import { clamp, ramp } from '../utils/geometry';
import type { HandContext } from './context';

/**
 * İşaret parmağı.
 *
 * Index straight AND the others curled, so the two readings are multiplied
 * rather than averaged. Averaging would let an open palm score 0.5 and drift
 * over the threshold; the product dies as soon as either half is wrong.
 *
 * The thumb is ignored. People point with it tucked, resting on the middle
 * finger or straight out, and it never changes what they mean.
 */
export function detectFingerPoint(ctx: HandContext): DetectorResult {
  const { hand, th } = ctx;

  const folded = (hand.middleFolded + hand.ringFolded + hand.pinkyFolded) / 3;
  const straight = ramp(hand.indexExtended, 0.45, 0.85);
  const curled = ramp(folded, 0.4, 0.85);

  const score = clamp(straight * curled);

  return {
    name: 'fingerPoint',
    active: score >= th.fingerPoint,
    score,
    debug: {
      straight,
      curled,
      indexExtended: hand.indexExtended,
      middleFolded: hand.middleFolded,
      ringFolded: hand.ringFolded,
      pinkyFolded: hand.pinkyFolded,
    },
  };
}
