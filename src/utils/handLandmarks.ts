import type { HandMetrics, Point } from '../types';
import { angleDeg, clamp, dist, ramp, ratio } from './geometry';

/**
 * MediaPipe hand model: 21 points, wrist at 0, then four points per finger
 * running thumb -> pinky, each going MCP (knuckle) -> PIP -> DIP -> TIP.
 */
export const HAND = {
  wrist: 0,
  thumb: { mcp: 2, pip: 3, tip: 4 },
  index: { mcp: 5, pip: 6, dip: 7, tip: 8 },
  middle: { mcp: 9, pip: 10, dip: 11, tip: 12 },
  ring: { mcp: 13, pip: 14, dip: 15, tip: 16 },
  pinky: { mcp: 17, pip: 18, dip: 19, tip: 20 },
} as const;

export const HAND_CONNECTIONS: Array<[number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20], [0, 17],
];

function toSquare(p: Point, aspect: number): Point {
  return { x: p.x * aspect, y: p.y };
}

/**
 * How straight a finger is, as 0..1.
 *
 * A straight finger puts its tip much further from the wrist than its middle
 * joint; a curled one folds the tip back towards the palm. Dividing by hand
 * size keeps this honest at any distance from the camera. Using the wrist as
 * the anchor also means it works regardless of which way the hand is turned.
 */
function extension(wrist: Point, pip: Point, tip: Point, handSize: number): number {
  const reach = ratio(dist(wrist, tip) - dist(wrist, pip), handSize);
  // reach ~0.55 for a straight finger, ~-0.05 for a fully folded one.
  return ramp(reach, 0.02, 0.45);
}

/**
 * Reduces one hand to the numbers the gesture detectors need.
 * `prev` and `dtSeconds` are only used for fingertip velocity.
 */
export function computeHandMetrics(
  raw: Point[],
  aspect: number,
  prev: HandMetrics | null,
  dtSeconds: number,
): HandMetrics | null {
  if (!raw || raw.length < 21) return null;

  const at = (i: number): Point => toSquare(raw[i], aspect);
  const wrist = at(HAND.wrist);

  // Wrist to middle knuckle: the most rigid span on the hand, so it is our
  // normalization unit the way interocular distance is for the face.
  const handSize = dist(wrist, at(HAND.middle.mcp));
  if (handSize < 1e-5) return null;

  const indexTip = at(HAND.index.tip);
  const thumbTip = at(HAND.thumb.tip);
  const middleTip = at(HAND.middle.tip);
  const indexExtended = extension(wrist, at(HAND.index.pip), indexTip, handSize);
  const middleFolded = 1 - extension(wrist, at(HAND.middle.pip), middleTip, handSize);
  const ringFolded = 1 - extension(wrist, at(HAND.ring.pip), at(HAND.ring.tip), handSize);
  const pinkyFolded = 1 - extension(wrist, at(HAND.pinky.pip), at(HAND.pinky.tip), handSize);

  // Palm centre as the centroid of the wrist and three knuckles. More stable
  // than any single landmark, and it stays put while the fingers move.
  const knuckles = [wrist, at(HAND.index.mcp), at(HAND.middle.mcp), at(HAND.pinky.mcp)];
  const palm = {
    x: knuckles.reduce((s, p) => s + p.x, 0) / knuckles.length,
    y: knuckles.reduce((s, p) => s + p.y, 0) / knuckles.length,
  };

  let velocity = 0;
  if (prev && dtSeconds > 0) {
    velocity = Math.abs(indexTip.x - prev.indexTip.x) / handSize / dtSeconds;
  }

  return {
    handSize,
    indexExtended,
    middleFolded,
    ringFolded,
    pinkyFolded,
    grip: (1 - indexExtended + middleFolded + ringFolded + pinkyFolded) / 4,
    // Thumb-to-fingertip distance is what separates a pinch from an open hand.
    // Dividing by hand size means the same pinch reads the same at any distance.
    pinchIndex: dist(thumbTip, indexTip) / handSize,
    pinchMiddle: dist(thumbTip, middleTip) / handSize,
    thumbTip,
    // Screen y grows downwards, so a thumb held up sits at a SMALLER y than
    // the palm. Subtracting in this order makes "up" positive.
    thumbRise: (palm.y - thumbTip.y) / handSize,
    indexTip,
    palm,
    indexAngle: angleDeg(at(HAND.index.mcp), indexTip),
    velocity: clamp(velocity, 0, 50),
  };
}
