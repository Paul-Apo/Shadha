import "server-only";
import type { NextRequest } from "next/server";
import { z } from "zod";
import type { ServerEnv } from "./env";
import { PAIR_COOKIE, pairCookieOptions, signPairing } from "./pairing";
import { pinMatches } from "./pin";
import { errorResponse } from "./proxy";
import { createRateLimiter, type RateLimiter } from "./rate-limit";

export const PIN_ATTEMPTS = 5;
export const PIN_WINDOW_MS = 10 * 60 * 1000;
/** Ceiling across every client, so rotating IP addresses doesn't buy more guesses. */
export const PIN_ATTEMPTS_GLOBAL = 20;

export function createPinLimiters(): { perClient: RateLimiter; global: RateLimiter } {
  return {
    perClient: createRateLimiter({ limit: PIN_ATTEMPTS, windowMs: PIN_WINDOW_MS }),
    global: createRateLimiter({ limit: PIN_ATTEMPTS_GLOBAL, windowMs: PIN_WINDOW_MS }),
  };
}

const pairBodySchema = z.object({ pin: z.string().max(32) }).strict();

function clientKey(request: NextRequest): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

function tooMany(retryAfterMs: number): Response {
  const response = errorResponse(429, "too_many_attempts", "Too many PIN attempts");
  response.headers.set("retry-after", String(Math.ceil(retryAfterMs / 1000)));
  return response;
}

/** Checks the operator's PIN and, if right, sets the signed pairing cookie. */
export async function handlePair(
  request: NextRequest,
  deps: {
    env: Pick<ServerEnv, "KIOSK_PIN" | "KIOSK_COOKIE_SECRET" | "GOOGLE_CLIENT_ID">;
    limiters: ReturnType<typeof createPinLimiters>;
  },
): Promise<Response> {
  if (deps.env.GOOGLE_CLIENT_ID)
    return errorResponse(403, "google_required", "Sign in with Google");
  const perClient = deps.limiters.perClient.hit(clientKey(request));
  if (!perClient.allowed) return tooMany(perClient.retryAfterMs);
  const global = deps.limiters.global.hit("all");
  if (!global.allowed) return tooMany(global.retryAfterMs);

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return errorResponse(400, "bad_request", "Body is not valid JSON");
  }
  const body = pairBodySchema.safeParse(json);
  if (!body.success) return errorResponse(400, "bad_request", "Invalid request body");

  if (!pinMatches(body.data.pin, deps.env.KIOSK_PIN)) {
    return errorResponse(401, "wrong_pin", "Wrong PIN");
  }

  const response = Response.json({ paired: true }, { headers: { "cache-control": "no-store" } });
  const token = await signPairing(deps.env.KIOSK_COOKIE_SECRET);
  response.headers.append("set-cookie", serializeCookie(PAIR_COOKIE, token));
  return response;
}

function serializeCookie(name: string, value: string): string {
  const o = pairCookieOptions;
  return [
    `${name}=${value}`,
    `Path=${o.path}`,
    `Max-Age=${o.maxAge}`,
    "HttpOnly",
    "Secure",
    "SameSite=Strict",
  ].join("; ");
}
