import type { DetectorResult } from '../types';
import { clamp, dist, ramp } from '../utils/geometry';
import type { HandContext } from './context';

/**
 * Telefon veya telsiz tutma. Elini kapatıp yüzüne yaklaştırınca.
 *
 * MediaPipe cannot see the phone. It has no idea there is an object in your
 * hand at all. So this detector does not look for a phone, it looks for the
 * shape a hand makes when it is holding one near your head: fingers curled
 * into a grip, palm close to the face.
 *
 * Distance is measured to the closer of the eyes or the mouth, since people
 * hold a phone to their ear but a walkie-talkie to their mouth. Everything is
 * divided by interocular distance, so leaning towards the camera does not
 * suddenly make your hand look closer to your head.
 *
 * The face reference comes from the same frame. If no face is visible we bail
 * out rather than guess, because "near the head" is meaningless without a head.
 */
export function detectPhoneHold(ctx: HandContext): DetectorResult {
  const { hand, face, th } = ctx;

  if (!face) {
    return { name: 'phoneHold', active: false, score: 0, debug: { noFace: 1 } };
  }

  const toEyes = dist(hand.palm, face.eyes) / face.interocular;
  const toMouth = dist(hand.palm, face.mouth) / face.interocular;
  const distance = Math.min(toEyes, toMouth);

  const proximity = ramp(distance, 2.8, 1.3);
  const gripping = ramp(hand.grip, 0.45, 0.8);

  const score = clamp(proximity * gripping);

  return {
    name: 'phoneHold',
    active: score >= th.phoneHold,
    score,
    debug: { distance, proximity, gripping, grip: hand.grip },
  };
}
