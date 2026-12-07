import { FaceLandmarker } from '@mediapipe/tasks-vision';
import type { Point } from '../types';
import { EXPRESSION_SPANS, MEASURED_POINTS, UNIT_SPAN, hasSpans } from './landmarks';
import { HAND, HAND_CONNECTIONS } from './handLandmarks';

/** Overlay palette. Each feature gets its own colour so you can read the mesh. */
export const OVERLAY = {
  tessellation: 'rgba(240, 233, 221, 0.14)',
  dots: 'rgba(240, 233, 221, 0.5)',
  oval: 'rgba(240, 233, 221, 0.4)',
  iris: '#8BA86A',
  /** The spans of the expression currently winning. */
  active: '#F5B61A',
  /** The eye-corner span: present but never the thing you are looking at. */
  unit: 'rgba(240, 233, 221, 0.45)',
  hand: '#F0E9DD',
  index: '#C0392C',
  tip: '#F5B61A',
} as const;

export type OverlayMode = 'off' | 'features' | 'mesh';

function px(p: Point, w: number, h: number): [number, number] {
  return [p.x * w, p.y * h];
}

/** Draws a list of MediaPipe Connection pairs in one path. */
function connections(
  ctx: CanvasRenderingContext2D,
  pts: Point[],
  pairs: ReadonlyArray<{ start: number; end: number }>,
  w: number,
  h: number,
  colour: string,
  width: number,
): void {
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.beginPath();
  for (const { start, end } of pairs) {
    const a = pts[start];
    const b = pts[end];
    if (!a || !b) continue;
    ctx.moveTo(...px(a, w, h));
    ctx.lineTo(...px(b, w, h));
  }
  ctx.stroke();
}


/** Draws one measured span: the line between a pair of landmarks. */
function span(
  ctx: CanvasRenderingContext2D,
  pts: Point[],
  pair: readonly [number, number],
  w: number,
  h: number,
  colour: string,
  width: number,
  dash: number[] = [],
): void {
  const a = pts[pair[0]];
  const b = pts[pair[1]];
  if (!a || !b) return;
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.setLineDash(dash);
  ctx.beginPath();
  ctx.moveTo(...px(a, w, h));
  ctx.lineTo(...px(b, w, h));
  ctx.stroke();
  ctx.setLineDash([]);
}

/**
 * Draws the face overlay.
 *
 * Two levels. 'features' draws only the parts the detectors actually measure,
 * which is what you want while tuning thresholds. 'mesh' adds MediaPipe's full
 * tessellation, the ~2600 triangle edges connecting all 478 points.
 *
 * The tessellation goes down first and faint so the measured features stay
 * readable on top. It is also the quickest way to spot bad tracking: if the
 * mesh slides or peels off your jaw, the problem is lighting or camera angle
 * and no amount of threshold tuning will fix it.
 */
export function drawFace(
  ctx: CanvasRenderingContext2D,
  pts: Point[],
  w: number,
  h: number,
  mode: OverlayMode,
  active: string,
): void {
  if (mode === 'off') return;

  if (mode === 'mesh') {
    connections(ctx, pts, FaceLandmarker.FACE_LANDMARKS_TESSELATION, w, h, OVERLAY.tessellation, 0.6);
    connections(ctx, pts, FaceLandmarker.FACE_LANDMARKS_FACE_OVAL, w, h, OVERLAY.oval, 1.5);
    // The iris points only exist because the model tracks them separately.
    // They are the easiest way to see whether tracking has locked on.
    connections(ctx, pts, FaceLandmarker.FACE_LANDMARKS_LEFT_IRIS, w, h, OVERLAY.iris, 1.5);
    connections(ctx, pts, FaceLandmarker.FACE_LANDMARKS_RIGHT_IRIS, w, h, OVERLAY.iris, 1.5);

    ctx.fillStyle = OVERLAY.dots;
    for (const p of pts) {
      const [x, y] = px(p, w, h);
      ctx.fillRect(x - 0.6, y - 0.6, 1.2, 1.2);
    }
  }

  // Every landmark a detector reads, faint. The spans of whatever expression
  // is currently winning, bright. So the overlay answers "which numbers is it
  // looking at right now" rather than just outlining a face.
  ctx.fillStyle = OVERLAY.dots;
  for (const i of MEASURED_POINTS) {
    const [x, y] = px(pts[i], w, h);
    ctx.beginPath();
    ctx.arc(x, y, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  // The unit everything else is divided by, so it is always on screen.
  span(ctx, pts, UNIT_SPAN, w, h, OVERLAY.unit, 1.2, [5, 4]);

  if (hasSpans(active)) {
    for (const pair of EXPRESSION_SPANS[active]) {
      span(ctx, pts, pair, w, h, OVERLAY.active, 2.4);
    }
    ctx.fillStyle = OVERLAY.active;
    for (const i of new Set(EXPRESSION_SPANS[active].flat())) {
      const [x, y] = px(pts[i], w, h);
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function drawHand(ctx: CanvasRenderingContext2D, pts: Point[], w: number, h: number): void {
  ctx.strokeStyle = OVERLAY.hand;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (const [a, b] of HAND_CONNECTIONS) {
    ctx.moveTo(...px(pts[a], w, h));
    ctx.lineTo(...px(pts[b], w, h));
  }
  ctx.stroke();

  ctx.fillStyle = OVERLAY.dots;
  for (const p of pts) {
    const [x, y] = px(p, w, h);
    ctx.beginPath();
    ctx.arc(x, y, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // The index finger drives both gestures, so it gets its own colour and a
  // marker on the tip we track for wagging.
  ctx.strokeStyle = OVERLAY.index;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(...px(pts[HAND.index.mcp], w, h));
  ctx.lineTo(...px(pts[HAND.index.pip], w, h));
  ctx.lineTo(...px(pts[HAND.index.dip], w, h));
  ctx.lineTo(...px(pts[HAND.index.tip], w, h));
  ctx.stroke();

  const [tx, ty] = px(pts[HAND.index.tip], w, h);
  ctx.fillStyle = OVERLAY.tip;
  ctx.beginPath();
  ctx.arc(tx, ty, 5, 0, Math.PI * 2);
  ctx.fill();
}

export function clear(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.clearRect(0, 0, w, h);
}
