import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PAIR_COOKIE, signPairing } from "./pairing";
import { handleProxy, type ProxyDeps } from "./proxy";

const SECRET = "c".repeat(32);
const SESSION = "6f1c2b9e-3a4d-4e5f-8a7b-1c2d3e4f5a6b";

let upstream: ReturnType<typeof vi.fn>;
let deps: ProxyDeps;

beforeEach(() => {
  upstream = vi.fn(async () => Response.json([], { headers: { "x-request-id": "req-1" } }));
  deps = {
    env: {
      API_URL: "http://api.test/",
      KIOSK_TOKEN: "t".repeat(40),
      KIOSK_COOKIE_SECRET: SECRET,
      KIOSK_ID: "stall-7",
    },
    fetch: upstream as unknown as typeof fetch,
  };
});

async function paired(): Promise<Record<string, string>> {
  return { cookie: `${PAIR_COOKIE}=${await signPairing(SECRET)}` };
}

function req(
  path: string,
  init: { method?: string; headers?: Record<string, string>; body?: string } = {},
) {
  return new NextRequest(`http://kiosk.test/api/k/${path}`, init);
}

const segs = (path: string) => path.split("?")[0]!.split("/");

describe("handleProxy", () => {
  it("returns 401 without a pairing cookie, even on unknown paths", async () => {
    for (const path of ["catalog/index", "nope/at/all"]) {
      const res = await handleProxy(req(path), segs(path), deps);
      expect(res.status).toBe(401);
      expect(await res.json()).toMatchObject({ error: { code: "unpaired" } });
    }
    expect(upstream).not.toHaveBeenCalled();
  });

  it("returns 401 for a cookie signed with another secret", async () => {
    const forged = await signPairing("x".repeat(32));
    const res = await handleProxy(
      req("catalog/index", { headers: { cookie: `${PAIR_COOKIE}=${forged}` } }),
      ["catalog", "index"],
      deps,
    );
    expect(res.status).toBe(401);
  });

  it("forwards allowlisted calls with the kiosk token and only allowlisted query params", async () => {
    const path = "products?lang=ar&q=oud&evil=1";
    const res = await handleProxy(req(path, { headers: await paired() }), ["products"], deps);
    expect(res.status).toBe(200);
    expect(res.headers.get("x-request-id")).toBe("req-1");
    expect(res.headers.get("cache-control")).toBe("no-store");

    const [url, init] = upstream.mock.calls[0] as [URL, RequestInit];
    expect(url.toString()).toBe("http://api.test/products?lang=ar&q=oud");
    expect((init.headers as Record<string, string>)["x-kiosk-token"]).toBe("t".repeat(40));
  });

  it("refuses paths and methods that aren't allowlisted", async () => {
    const headers = await paired();
    const cases: Array<[string, string]> = [
      ["GET", "openapi.json"],
      ["GET", "health"],
      ["GET", "recap/0123456789abcdef0123456789abcdef"],
      ["DELETE", "sessions/" + SESSION],
      ["GET", "products/not-a-uuid"],
      ["GET", "products/.."],
    ];
    for (const [method, path] of cases) {
      const res = await handleProxy(req(path, { method, headers }), segs(path), deps);
      expect(res.status, `${method} ${path}`).toBe(404);
    }
    expect(upstream).not.toHaveBeenCalled();
  });

  it("adds the kiosk id when a visit starts and rejects extra fields", async () => {
    const headers = { ...(await paired()), "content-type": "application/json" };
    upstream.mockResolvedValueOnce(
      Response.json({ sessionId: SESSION, language: "ar" }, { status: 201 }),
    );

    const ok = await handleProxy(
      req("sessions", { method: "POST", headers, body: JSON.stringify({ language: "ar" }) }),
      ["sessions"],
      deps,
    );
    expect(ok.status).toBe(201);
    const [, init] = upstream.mock.calls[0] as [URL, RequestInit];
    expect(JSON.parse(init.body as string)).toEqual({ language: "ar", kioskId: "stall-7" });

    const spoofed = await handleProxy(
      req("sessions", {
        method: "POST",
        headers,
        body: JSON.stringify({ language: "ar", kioskId: "other" }),
      }),
      ["sessions"],
      deps,
    );
    expect(spoofed.status).toBe(400);
  });

  it("validates bodies with the shared schemas before forwarding", async () => {
    const headers = { ...(await paired()), "content-type": "application/json" };
    const path = `sessions/${SESSION}/checkout`;
    const bad = await handleProxy(
      req(path, { method: "POST", headers, body: JSON.stringify({ items: [] }) }),
      segs(path),
      deps,
    );
    expect(bad.status).toBe(400);
    const notJson = await handleProxy(
      req(path, { method: "POST", headers, body: "{" }),
      segs(path),
      deps,
    );
    expect(notJson.status).toBe(400);
    expect(upstream).not.toHaveBeenCalled();
  });

  it("passes 204 through and answers 502 when the API is down", async () => {
    const headers = await paired();
    const path = `sessions/${SESSION}/end`;
    upstream.mockResolvedValueOnce(new Response(null, { status: 204 }));
    expect(
      (await handleProxy(req(path, { method: "POST", headers }), segs(path), deps)).status,
    ).toBe(204);

    upstream.mockRejectedValueOnce(new TypeError("fetch failed"));
    const down = await handleProxy(req("catalog/index", { headers }), ["catalog", "index"], deps);
    expect(down.status).toBe(502);
    expect(await down.json()).toMatchObject({ error: { code: "upstream_unavailable" } });
  });
});
