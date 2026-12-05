import type { Point } from '../types';

export const clamp = (v: number, lo = 0, hi = 1): number => (v < lo ? lo : v > hi ? hi : v);

/** Euclidean distance in the XY plane. We ignore z: it is noisy and unitless. */
export function dist(a: Point, b: Point): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

export function midpoint(a: Point, b: Point): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

/** Angle of the vector a -> b in degrees. 0 points right, 90 points down. */
export function angleDeg(a: Point, b: Point): number {
  return (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
}

/**
 * Maps a raw measurement onto 0..1.
 * `at0` is the value that should read as "not happening at all",
 * `at1` is the value that should read as "fully happening".
 * Works in both directions, so at0 may be larger than at1.
 */
export function ramp(value: number, at0: number, at1: number): number {
  if (at1 === at0) return 0;
  return clamp((value - at0) / (at1 - at0));
}

/** Weighted average that ignores undefined contributors. */
export function weighted(parts: Array<[value: number, weight: number]>): number {
  let sum = 0;
  let total = 0;
  for (const [value, weight] of parts) {
    if (!Number.isFinite(value)) continue;
    sum += value * weight;
    total += weight;
  }
  return total > 0 ? sum / total : 0;
}

/** Safe division: returns 0 rather than Infinity when the divisor collapses. */
export function ratio(a: number, b: number): number {
  return b > 1e-6 ? a / b : 0;
}
