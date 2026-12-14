import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { PAIR_COOKIE, pairCookieOptions, signPairing } from "./pairing";
import type { ServerEnv } from "./env";

const challengeCookie = "__Host-shada_google";
const headers = { "Cache-Control": "private, no-store" };
const options = { httpOnly: true, secure: true, sameSite: "strict", path: "/" } as const;
type Settings = Pick<
  ServerEnv,
  "GOOGLE_CLIENT_ID" | "KIOSK_OPERATOR_EMAILS" | "KIOSK_COOKIE_SECRET" | "API_URL"
>;

export function googleChallenge() {
  const secret = randomBytes(32).toString("base64url");
  const nonce = createHash("sha256").update(secret).digest("hex");
  const response = NextResponse.json({ nonce }, { headers });
  response.cookies.set(challengeCookie, secret, { ...options, maxAge: 600 });
  return response;
}

const bodySchema = z.strictObject({
  credential: z.string().min(1).max(8192),
  destination: z.enum(["kiosk", "studio"]),
});
const authConfig = z.object({ url: z.url(), anonKey: z.string().min(1) });
const session = z.object({
  access_token: z.string().min(1),
  refresh_token: z.string().min(1),
  user: z.object({ email: z.email(), email_confirmed_at: z.string().min(1) }),
});
const membership = z.object({ makers: z.array(z.object({ id: z.uuid() })).length(1) });

export async function pairWithGoogle(request: NextRequest, env: Settings, send = fetch) {
  const nonce = request.cookies.get(challengeCookie)?.value;
  const deny = (status = 403) => NextResponse.json({ paired: false }, { status, headers });
  if (
    !env.GOOGLE_CLIENT_ID ||
    !nonce ||
    request.headers.get("content-type") !== "application/json" ||
    request.headers.get("origin") !== request.nextUrl.origin
  )
    return deny();
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return deny();
  const api = env.API_URL.replace(/\/+$/, "");
  const init = {
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(15000),
  } as const;
  try {
    const config = await send(api + "/admin/auth", init);
    if (!config.ok) return deny(503);
    const { url, anonKey } = authConfig.parse(await config.json());
    // Supabase verifies Google's signature, audience, expiration and SHA-256 nonce.
    const grant = await send(url + "/auth/v1/token?grant_type=id_token", {
      ...init,
      method: "POST",
      headers: { apikey: anonKey, "content-type": "application/json" },
      body: JSON.stringify({ provider: "google", id_token: body.data.credential, nonce }),
    });
    if (!grant.ok) return deny(grant.status >= 500 ? 503 : 403);
    const { access_token, refresh_token, user } = session.parse(await grant.json());
    const bearer = "Bearer " + access_token;
    let keepSession = false;
    try {
      const allowed = env.KIOSK_OPERATOR_EMAILS?.split(",").map((s) => s.trim().toLowerCase());
      if (allowed && !allowed.includes(user.email.toLowerCase())) return deny();
      // The API validates the user and applies the stall membership policies.
      const catalog = await send(api + "/admin/catalog", {
        ...init,
        headers: { Authorization: bearer },
      });
      if (!catalog.ok) return deny(catalog.status >= 500 ? 503 : 403);
      if (!membership.safeParse(await catalog.json()).success) return deny();
      const studio = body.data.destination === "studio";
      const response = NextResponse.json(
        studio ? { access_token, refresh_token } : { paired: true },
        { headers },
      );
      response.cookies.set(challengeCookie, "", { ...options, maxAge: 0 });
      if (studio) keepSession = true;
      else
        response.cookies.set(
          PAIR_COOKIE,
          await signPairing(env.KIOSK_COOKIE_SECRET),
          pairCookieOptions,
        );
      return response;
    } finally {
      // A shared screen keeps only the anonymous pairing cookie.
      if (!keepSession)
        await send(url + "/auth/v1/logout?scope=local", {
          method: "POST",
          headers: { apikey: anonKey, Authorization: bearer },
          redirect: "error",
          signal: AbortSignal.timeout(3000),
        }).catch(() => undefined);
    }
  } catch {
    return deny(503);
  }
}
