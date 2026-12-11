/** A fixed-window counter held in memory (per server instance). */
export interface RateLimiter {
  /** Counts one attempt for `key`; returns whether it is allowed. */
  hit(key: string, now?: number): { allowed: true } | { allowed: false; retryAfterMs: number };
}

export function createRateLimiter(options: { limit: number; windowMs: number }): RateLimiter {
  const windows = new Map<string, { count: number; resetAt: number }>();

  return {
    hit(key, now = Date.now()) {
      // Drop finished windows so the map can't grow without bound.
      for (const [k, w] of windows) if (w.resetAt <= now) windows.delete(k);

      const current = windows.get(key) ?? { count: 0, resetAt: now + options.windowMs };
      current.count += 1;
      windows.set(key, current);

      if (current.count > options.limit) {
        return { allowed: false, retryAfterMs: current.resetAt - now };
      }
      return { allowed: true };
    },
  };
}
