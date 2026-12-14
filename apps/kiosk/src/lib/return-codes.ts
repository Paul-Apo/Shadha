import type { Locale } from "./locale";

// A shared kiosk can serve another visitor during a trip to the counter.
// Only an opaque recap link and its language live here, never basket contents or payment status.
const TEN_MINUTES = 600_000;
export function createReturnCodes() {
  const pending = new Map<string, { url: string; language: Locale; expires: number }>();
  let misses = 0;
  let blockedUntil = 0;
  return {
    issue(url: string, language: Locale) {
      let code: string;
      do {
        code = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0]! % 900000));
      } while (pending.has(code));
      pending.set(code, { url, language, expires: Date.now() + TEN_MINUTES });
      setTimeout(() => {
        const entry = pending.get(code);
        if (entry && entry.expires <= Date.now()) pending.delete(code);
      }, TEN_MINUTES);
      return code;
    },
    discard(code: string) {
      pending.delete(code);
    },
    redeem(code: string) {
      if (Date.now() < blockedUntil) return null;
      const entry = pending.get(code);
      if (!entry || entry.expires <= Date.now()) {
        if (++misses >= 5) {
          blockedUntil = Date.now() + 30000;
          misses = 0;
        }
        return null;
      }
      pending.delete(code);
      misses = 0;
      return { url: entry.url, language: entry.language };
    },
  };
}
