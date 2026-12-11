import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";

/** Compares PINs in constant time (hashing first so lengths don't leak). */
export function pinMatches(candidate: string, expected: string): boolean {
  const a = createHash("sha256").update(candidate).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}
