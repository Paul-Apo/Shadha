import { describe, expect, it } from "vitest";
import { signPairing, verifyPairing } from "./pairing";
import { pinMatches } from "./pin";
import { createRateLimiter } from "./rate-limit";

const SECRET = "k".repeat(32);

describe("pairing cookie", () => {
  it("verifies its own tokens and rejects tampered, foreign or missing ones", async () => {
    const token = await signPairing(SECRET);
    expect(await verifyPairing(token, SECRET)).toBe(true);
    expect(await verifyPairing(token, "z".repeat(32))).toBe(false);
    expect(await verifyPairing(`${token.slice(0, -2)}xx`, SECRET)).toBe(false);
    expect(await verifyPairing(undefined, SECRET)).toBe(false);
    expect(await verifyPairing("not.a.jwt", SECRET)).toBe(false);
  });

  it("expires after 30 days", async () => {
    const old = await signPairing(SECRET, new Date(Date.now() - 31 * 24 * 60 * 60 * 1000));
    expect(await verifyPairing(old, SECRET)).toBe(false);
    const recent = await signPairing(SECRET, new Date(Date.now() - 29 * 24 * 60 * 60 * 1000));
    expect(await verifyPairing(recent, SECRET)).toBe(true);
  });
});

describe("pinMatches", () => {
  it("matches only the exact PIN", () => {
    expect(pinMatches("123456", "123456")).toBe(true);
    expect(pinMatches("12345", "123456")).toBe(false);
    expect(pinMatches("", "123456")).toBe(false);
  });
});

describe("createRateLimiter", () => {
  it("opens a new window once the old one ends", () => {
    const limiter = createRateLimiter({ limit: 2, windowMs: 1000 });
    expect(limiter.hit("a", 0).allowed).toBe(true);
    expect(limiter.hit("a", 10).allowed).toBe(true);
    expect(limiter.hit("a", 20)).toEqual({ allowed: false, retryAfterMs: 980 });
    expect(limiter.hit("a", 1000).allowed).toBe(true);
  });
});
