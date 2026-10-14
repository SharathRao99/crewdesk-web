// How a progress meter should look. One place, so every bar in the app agrees on what "running low" means.

export type MeterTone = "good" | "warn" | "over";

/** A balance that gets used up (leave): calm while there is plenty, amber when a quarter or less is left, red once it is overdrawn. */
export function toneForRemaining(remaining: number, total: number): MeterTone {
  if (remaining < 0) return "over";
  if (total <= 0) return "good";
  return remaining / total <= 0.25 ? "warn" : "good";
}

/** A usage measured against a limit (work from home): amber from three quarters of the limit, red past it. */
export function toneForUsage(used: number, limit: number): MeterTone {
  if (limit <= 0) return "good";
  if (used > limit) return "over";
  return used / limit >= 0.75 ? "warn" : "good";
}

/** Fraction 0..1 of the bar to fill. */
export const clamp01 = (n: number) => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0);
