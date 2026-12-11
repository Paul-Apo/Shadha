import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { createPinLimiters, handlePair, PIN_ATTEMPTS } from "./pair";
import { PAIR_COOKIE, verifyPairing } from "./pairing";

const env = { KIOSK_PIN: "482913", KIOSK_COOKIE_SECRET: "s".repeat(32) };

function attempt(pin: string, ip = "203.0.113.5") {
  return new NextRequest("http://kiosk.test/api/pair", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": ip },
    body: JSON.stringify({ pin }),
  });
}

describe("handlePair", () => {
  it("sets a signed, httpOnly, secure, strict cookie for the right PIN", async () => {
    const res = await handlePair(attempt("482913"), { env, limiters: createPinLimiters() });
    expect(res.status).toBe(200);
    const cookie = res.headers.get("set-cookie") ?? "";
    expect(cookie).toMatch(new RegExp(`^${PAIR_COOKIE}=`));
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("Secure");
    expect(cookie).toContain("SameSite=Strict");
    expect(cookie).toContain(`Max-Age=${30 * 24 * 60 * 60}`);

    const token = cookie.split(";")[0]!.split("=")[1];
    expect(await verifyPairing(token, env.KIOSK_COOKIE_SECRET)).toBe(true);
  });

  it("refuses a wrong PIN without setting a cookie", async () => {
    const res = await handlePair(attempt("000000"), { env, limiters: createPinLimiters() });
    expect(res.status).toBe(401);
    expect(res.headers.get("set-cookie")).toBeNull();
  });

  it("allows 5 attempts per client per 10 minutes, then 429 even for the right PIN", async () => {
    const limiters = createPinLimiters();
    for (let i = 0; i < PIN_ATTEMPTS; i++) {
      expect((await handlePair(attempt("111111"), { env, limiters })).status).toBe(401);
    }
    const blocked = await handlePair(attempt("482913"), { env, limiters });
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get("retry-after"))).toBeGreaterThan(0);

    // Another client still gets its own attempts.
    expect((await handlePair(attempt("482913", "198.51.100.9"), { env, limiters })).status).toBe(
      200,
    );
  });

  it("caps attempts across all clients", async () => {
    const limiters = createPinLimiters();
    let last = 0;
    for (let i = 0; i < 25; i++) {
      last = (await handlePair(attempt("111111", `10.0.0.${i}`), { env, limiters })).status;
    }
    expect(last).toBe(429);
  });
});
