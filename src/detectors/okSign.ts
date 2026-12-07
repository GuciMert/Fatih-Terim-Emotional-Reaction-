import type { DetectorResult } from '../types';
import { clamp, ramp } from '../utils/geometry';
import type { HandContext } from './context';

/**
 * OK işareti. Başparmak ve işaret parmağı halka yapar, diğer üçü açık kalır.
 *
 * The whole detector rests on one measurement: the gap between the thumb tip
 * and the index tip, divided by hand size. Touching gives roughly 0.2, a
 * relaxed open hand gives 0.9 and up.
 *
 * The extended-fingers half is what stops this from firing on every pinch. It
 * is also the only thing separating OK from the money gesture, which pinches
 * the same two fingers but curls the other three. Both detectors check the
 * same fingers and want opposite answers, so they cannot both win.
 */
export function detectOkSign(ctx: HandContext): DetectorResult {
  const { hand, th } = ctx;

  const pinch = ramp(hand.pinchIndex, 0.6, 0.28);
  const othersOpen = ramp(1 - (hand.ringFolded + hand.pinkyFolded) / 2, 0.35, 0.75);

  const score = clamp(pinch * othersOpen);

  return {
    name: 'okSign',
    active: score >= th.okSign,
    score,
    debug: { pinch, othersOpen, pinchIndex: hand.pinchIndex },
  };
}
