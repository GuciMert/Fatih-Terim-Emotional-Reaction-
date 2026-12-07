import type { DetectorResult } from '../types';
import { clamp, ramp } from '../utils/geometry';
import type { HandContext } from './context';

/**
 * Açık avuç. Bay bay.
 *
 * The simplest detector here: every finger straight, nothing touching.
 *
 * The pinch check is the only subtlety. Without it an OK sign scores high,
 * because OK also leaves three fingers extended. Requiring the thumb to sit
 * away from the index tip keeps the two apart.
 */
export function detectOpenPalm(ctx: HandContext): DetectorResult {
  const { hand, th } = ctx;

  const spread = ramp(1 - hand.grip, 0.55, 0.88);
  const notPinching = ramp(hand.pinchIndex, 0.45, 0.8);

  const score = clamp(spread * notPinching);

  return {
    name: 'openPalm',
    active: score >= th.openPalm,
    score,
    debug: { spread, notPinching, grip: hand.grip },
  };
}
