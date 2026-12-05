/**
 * Exponential moving average.
 *
 *   smoothed = alpha * current + (1 - alpha) * previous
 *
 * MediaPipe landmarks jitter by a pixel or two every frame even when you sit
 * perfectly still. Without this the scores flicker across the threshold and the
 * reaction image strobes.
 */
export class Ema {
  private value: number | null = null;

  constructor(private alpha: number) {}

  setAlpha(alpha: number): void {
    this.alpha = alpha;
  }

  push(sample: number): number {
    if (!Number.isFinite(sample)) return this.value ?? 0;
    this.value = this.value === null ? sample : this.alpha * sample + (1 - this.alpha) * this.value;
    return this.value;
  }

  get current(): number {
    return this.value ?? 0;
  }

  reset(): void {
    this.value = null;
  }
}

/** Keeps one Ema per named field, created on demand. */
export class EmaBank {
  private lanes = new Map<string, Ema>();

  constructor(private alpha: number) {}

  setAlpha(alpha: number): void {
    if (alpha === this.alpha) return;
    this.alpha = alpha;
    for (const lane of this.lanes.values()) lane.setAlpha(alpha);
  }

  push(key: string, sample: number): number {
    let lane = this.lanes.get(key);
    if (!lane) {
      lane = new Ema(this.alpha);
      this.lanes.set(key, lane);
    }
    return lane.push(sample);
  }

  /**
   * Smooths every numeric field of an object and returns a new object of the
   * same shape. Used for the whole FaceMetrics record and for the blendshape
   * lookup in one call each.
   */
  smoothObject<T extends object>(prefix: string, source: T): T {
    const out: Record<string, number> = {};
    for (const [key, value] of Object.entries(source)) {
      out[key] = this.push(`${prefix}.${key}`, value as number);
    }
    return out as T;
  }

  reset(): void {
    this.lanes.clear();
  }
}
