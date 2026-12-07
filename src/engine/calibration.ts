import type { Baseline, Blendshapes, FaceMetrics } from '../types';
import { clamp } from '../utils/geometry';

const STORAGE_KEY = 'terim-cam.baseline.v1';

/**
 * Rough population averages, used only until you press Calibrate.
 *
 * These are the numbers for a generic relaxed adult face, all in interocular
 * units: mouth about half the eye-corner span, brows a fifth of it above the
 * lids, and so on. They get you a working app on first load, but faces vary
 * enough that calibration is what makes detection feel accurate.
 */
export const DEFAULT_METRICS: FaceMetrics = {
  faceWidth: 0.35,
  interocular: 0.12,
  mouthWidth: 0.56,
  mouthOpen: 0.03,
  lipThickness: 0.2,
  cornerLift: 0.0,
  browHeight: 0.2,
  browAsymmetry: 0.008,
  eyeOpenness: 0.11,
  eyeAsymmetry: 0.006,
  headTilt: 0,
  yawRatio: 0,
  frontalness: 1,
  noseToChin: 0.68,
};

export const DEFAULT_BASELINE: Baseline = {
  metrics: DEFAULT_METRICS,
  blend: {},
  capturedAt: 0,
  samples: 0,
};

/** How long the Calibrate button collects for. */
export const CALIBRATION_MS = 2000;

/**
 * Averages face metrics over a couple of seconds of "just sit there normally".
 *
 * Averaging rather than snapshotting matters: a single frame can catch you
 * mid-blink, which would bake a half-closed eye into your neutral and make the
 * scrunch detector permanently suspicious.
 */
export class Calibrator {
  private metricSums: Record<string, number> = {};
  private blendSums: Blendshapes = {};
  private count = 0;
  private startedAt = 0;
  private running = false;

  start(now: number): void {
    this.metricSums = {};
    this.blendSums = {};
    this.count = 0;
    this.startedAt = now;
    this.running = true;
  }

  get isRunning(): boolean {
    return this.running;
  }

  /** 0..1, for the progress bar. */
  progress(now: number): number {
    if (!this.running) return 0;
    return clamp((now - this.startedAt) / CALIBRATION_MS);
  }

  /** Feed one frame. Returns a finished Baseline on the last frame, else null. */
  push(metrics: FaceMetrics, blend: Blendshapes, now: number): Baseline | null {
    if (!this.running) return null;

    for (const [key, value] of Object.entries(metrics)) {
      this.metricSums[key] = (this.metricSums[key] ?? 0) + value;
    }
    for (const [key, value] of Object.entries(blend)) {
      this.blendSums[key] = (this.blendSums[key] ?? 0) + value;
    }
    this.count += 1;

    if (now - this.startedAt < CALIBRATION_MS) return null;

    this.running = false;
    // Fewer than ~10 usable frames means the face was not really there.
    if (this.count < 10) return null;

    const metricsAvg = {} as Record<string, number>;
    for (const [key, sum] of Object.entries(this.metricSums)) metricsAvg[key] = sum / this.count;
    const blendAvg: Blendshapes = {};
    for (const [key, sum] of Object.entries(this.blendSums)) blendAvg[key] = sum / this.count;

    return {
      metrics: metricsAvg as unknown as FaceMetrics,
      blend: blendAvg,
      capturedAt: now,
      samples: this.count,
    };
  }

  cancel(): void {
    this.running = false;
  }
}

/**
 * Rescales blendshapes against your neutral face.
 *
 * Plenty of people rest at mouthPucker 0.12 or browDown 0.2 without meaning
 * anything by it. Subtracting the neutral and re-stretching to 0..1 means a
 * score of 0.5 always means "halfway from YOUR relaxed face to the full
 * movement", which is what the thresholds assume.
 */
export function normalizeBlendshapes(current: Blendshapes, baseline: Blendshapes): Blendshapes {
  const out: Blendshapes = {};
  for (const [key, value] of Object.entries(current)) {
    const base = baseline[key] ?? 0;
    out[key] = clamp((value - base) / Math.max(1 - base, 0.25));
  }
  return out;
}

export function saveBaseline(baseline: Baseline): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(baseline));
  } catch {
    // Private browsing or a full quota. Calibration still works in memory.
  }
}

/**
 * Loads a saved calibration, filling in anything the saved copy is missing.
 *
 * This matters more than it looks. A baseline saved by an older build has
 * whatever metrics existed back then and nothing else. Read a field that was
 * added later and you get undefined, and the first subtraction turns it into
 * NaN. NaN then fails every threshold comparison silently, so the app keeps
 * tracking your face, keeps drawing the mesh, and never fires a single
 * expression. That is exactly what happened when yawRatio was introduced.
 *
 * So: merge over the defaults, then throw the whole thing out if any number
 * came back broken. A missing field quietly becoming a sane default is fine;
 * a missing field quietly becoming NaN is not.
 */
export function loadBaseline(): Baseline | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Baseline>;
    if (!parsed?.metrics?.interocular) return null;

    const metrics = { ...DEFAULT_METRICS, ...parsed.metrics };
    if (!Object.values(metrics).every((v) => Number.isFinite(v))) return null;

    return {
      metrics,
      blend: parsed.blend ?? {},
      capturedAt: parsed.capturedAt ?? 0,
      samples: parsed.samples ?? 0,
    };
  } catch {
    return null;
  }
}

export function clearBaseline(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}
