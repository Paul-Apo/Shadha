/** Root mean square of a block of samples (-1…1). */
export function rms(samples: ArrayLike<number>): number {
  if (samples.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i] ?? 0;
    sum += s * s;
  }
  return Math.sqrt(sum / samples.length);
}

export interface LevelShape {
  /** RMS below this counts as silence (room noise). */
  floor: number;
  /** RMS at or above this opens the mouth fully. */
  ceiling: number;
}

export const DEFAULT_LEVEL_SHAPE: LevelShape = { floor: 0.012, ceiling: 0.2 };

/** Maps an RMS value to mouthOpen 0–100, with a noise gate and a gentle curve. */
export function rmsToMouth(
  value: number,
  { floor, ceiling }: LevelShape = DEFAULT_LEVEL_SHAPE,
): number {
  if (value <= floor) return 0;
  const t = Math.min(1, (value - floor) / (ceiling - floor));
  return Math.round(Math.sqrt(t) * 100);
}

/** One step of attack/release smoothing: opens fast, closes a little slower. */
export function smooth(
  previous: number,
  next: number,
  dtMs: number,
  attackMs = 30,
  releaseMs = 90,
): number {
  const tau = next > previous ? attackMs : releaseMs;
  return previous + (next - previous) * (1 - Math.exp(-Math.max(dtMs, 0) / tau));
}
