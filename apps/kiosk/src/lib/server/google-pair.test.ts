import { NextRequest } from "next/server";
import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { googleChallenge, pairWithGoogle } from "./google-pair";
import { handlePair, createPinLimiters } from "./pair";
import { parseServerEnv } from "./env";
import { PAIR_COOKIE, verifyPairing } from "./pairing";

const env = parseServerEnv({
  GOOGLE_CLIENT_ID: "test.apps.googleusercontent.com",
  KIOSK_PIN: "123456",
  KIOSK_TOKEN: "t".repeat(32),
  KIOSK_COOKIE_SECRET: "x".repeat(32),
  API_URL: "https://api.example.org",
});
const origin = "https://screen.example.org";
const tokens = { access_token: "access", refresh_token: "refresh" };
function setup(destination = "kiosk", linked = true) {
  const challenge = googleChallenge();
  const cookie = challenge.cookies.getAll()[0]!;
  const request = new NextRequest(origin + "/api/pair/google", {
    method: "POST",
    headers: {
      origin,
      "content-type": "application/json",
      cookie: cookie.name + "=" + cookie.value,
    },
    body: JSON.stringify({ credential: "google-id", destination }),
  });
  const send = vi.fn<typeof fetch>().mockImplementation(async (url, init) => {
    switch (url) {
      case env.API_URL + "/admin/auth":
        return Response.json({ url: "https://auth.example.org", anonKey: "public" });
      case "https://auth.example.org/auth/v1/token?grant_type=id_token":
        return Response.json({
          ...tokens,
          user: { email: "operator@example.org", email_confirmed_at: "2026-01-01" },
        });
      case env.API_URL + "/admin/catalog":
        return Response.json({
          makers: linked ? [{ id: "00000000-0000-4000-a000-00000000000a" }] : [],
        });
      case "https://auth.example.org/auth/v1/logout?scope=local":
        return new Response(null, { status: 204 });
      default:
        throw Error("unexpected request " + init?.method);
    }
  });
  return { challenge, cookie, request, send };
}
describe("Google operator sign-in", () => {
  it("uses a browser challenge and grants a linked operator an anonymous screen only", async () => {
    const { challenge, cookie, request, send } = setup();
    expect(cookie.httpOnly).toBe(true);
    expect(await challenge.json()).toEqual({
      nonce: createHash("sha256").update(cookie.value).digest("hex"),
    });
    const res = await pairWithGoogle(request, env, send);
    expect(await res.json()).toEqual({ paired: true });
    expect(JSON.parse(String(send.mock.calls[1]?.[1]?.body))).toEqual({
      provider: "google",
      id_token: "google-id",
      nonce: cookie.value,
    });
    expect(send.mock.calls[2]?.[1]?.headers).toEqual({ Authorization: "Bearer access" });
    expect(send.mock.calls[3]?.[0]).toContain("/logout?scope=local");
    const token = res.cookies.get(PAIR_COOKIE)?.value;
    expect(await verifyPairing(token, env.KIOSK_COOKIE_SECRET)).toBe(true);
    expect(await verifyPairing(token, "x".repeat(32))).toBe(false);
    expect(res.cookies.get(cookie.name)?.maxAge).toBe(0);
  });
  it("does not pair a maker's phone", async () => {
    const { request, send } = setup("studio");
    const res = await pairWithGoogle(request, env, send);
    expect(await res.json()).toEqual(tokens);
    expect(res.cookies.has(PAIR_COOKIE)).toBe(false);
    expect(send).toHaveBeenCalledTimes(3);
  });
  it.each(["studio", "kiosk"])("denies an unlinked account at %s", async (mode) => {
    const { request, send } = setup(mode, false);
    const res = await pairWithGoogle(request, env, send);
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ paired: false });
    expect(res.cookies.has(PAIR_COOKIE)).toBe(false);
    expect(send.mock.calls.at(-1)?.[0]).toContain("/logout");
  });
  it("restricts a linked account when an operator address is configured", async () => {
    const { request, send } = setup();
    const res = await pairWithGoogle(
      request,
      { ...env, KIOSK_OPERATOR_EMAILS: "another@example.org" },
      send,
    );
    expect(res.status).toBe(403);
    expect(send.mock.calls.at(-1)?.[0]).toContain("/logout");
  });
  it("blocks an ambiguous stall assignment", async () => {
    const { request, send } = setup();
    const original = send.getMockImplementation()!;
    send.mockImplementation(async (url, init) =>
      url === env.API_URL + "/admin/catalog"
        ? Response.json({ makers: [{ id: crypto.randomUUID() }, { id: crypto.randomUUID() }] })
        : original(url, init),
    );
    expect((await pairWithGoogle(request, env, send)).status).toBe(403);
  });
  it("rejects an invalid grant", async () => {
    const { request, send } = setup();
    send
      .mockResolvedValueOnce(Response.json({ url: "https://auth.example.org", anonKey: "public" }))
      .mockResolvedValueOnce(new Response(null, { status: 400 }));
    expect((await pairWithGoogle(request, env, send)).status).toBe(403);
    expect(send).toHaveBeenCalledTimes(2);
  });
  it.each(["origin", "cookie"])("needs a same-site %s", async (header) => {
    const { request, send } = setup();
    request.headers.delete(header);
    expect((await pairWithGoogle(new NextRequest(request), env, send)).status).toBe(403);
    expect(send).not.toHaveBeenCalled();
  });
  it("disables PIN pairing in Google mode", async () => {
    const request = new NextRequest(origin + "/api/pair", {
      method: "POST",
      body: JSON.stringify({ pin: env.KIOSK_PIN }),
    });
    expect((await handlePair(request, { env, limiters: createPinLimiters() })).status).toBe(403);
  });
});
