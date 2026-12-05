import type { DetectorResult } from '../types';
import { clamp, ramp } from '../utils/geometry';
import type { HandContext } from './context';

/**
 * Başparmak yukarı.
 *
 * Two conditions. The other four fingers are curled into a fist, and the thumb
 * sits well above the palm.
 *
 * Height rather than thumb straightness, because the thumb only has two useful
 * joints and the straightness formula the other fingers use gives mushy
 * readings on it. Where the tip ends up relative to the palm is unambiguous.
 *
 * This does mean a sideways thumb scores low. That is intentional: a thumb held
 * out horizontally is usually a hitchhike or just a relaxed hand, not approval.
 */
export function detectThumbsUp(ctx: HandContext): DetectorResult {
  const { hand, th } = ctx;

  const fist = ramp((hand.middleFolded + hand.ringFolded + hand.pinkyFolded + (1 - hand.indexExtended)) / 4, 0.45, 0.8);
  const raised = ramp(hand.thumbRise, 0.35, 0.95);

  const score = clamp(fist * raised);

  return {
    name: 'thumbsUp',
    active: score >= th.thumbsUp,
    score,
    debug: { fist, raised, thumbRise: hand.thumbRise },
  };
}
