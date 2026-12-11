import "server-only";
import { SignJWT, jwtVerify } from "jose";

/** httpOnly cookie that marks this browser as a paired kiosk screen. */
export const PAIR_COOKIE = "shada_kiosk";
export const PAIR_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

const ISSUER = "shada-kiosk";
const AUDIENCE = "shada-kiosk-proxy";
const ALGORITHM = "HS256";

function key(secret: string): Uint8Array {
  return new TextEncoder().encode(secret);
}

export async function signPairing(secret: string, now = new Date()): Promise<string> {
  const issuedAt = Math.floor(now.getTime() / 1000);
  return new SignJWT({ paired: true })
    .setProtectedHeader({ alg: ALGORITHM })
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt(issuedAt)
    .setExpirationTime(issuedAt + PAIR_MAX_AGE_SECONDS)
    .sign(key(secret));
}

/** True only for an unexpired cookie signed with this secret. */
export async function verifyPairing(token: string | undefined, secret: string): Promise<boolean> {
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(token, key(secret), {
      issuer: ISSUER,
      audience: AUDIENCE,
      algorithms: [ALGORITHM],
    });
    return payload.paired === true;
  } catch {
    return false;
  }
}

export const pairCookieOptions = {
  httpOnly: true,
  secure: true,
  sameSite: "strict",
  path: "/",
  maxAge: PAIR_MAX_AGE_SECONDS,
} as const;
