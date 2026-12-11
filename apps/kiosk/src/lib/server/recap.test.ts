import { describe, expect, it, vi } from "vitest";
import { loadRecap } from "./recap";

vi.mock("server-only", () => ({}));

const TOKEN = "ab".repeat(16);
const RECAP = { visitDate: "2026-12-18", language: "ar", products: [], makers: [] };

const api = (res: Response) => {
  const fetch = vi.fn<(url: URL) => Promise<Response>>(async () => res);
  return { fetch: fetch as unknown as typeof globalThis.fetch, calls: fetch.mock.calls };
};

describe("loadRecap", () => {
  it("fetches the recap in the chosen language and validates it", async () => {
    const a = api(Response.json(RECAP));
    await expect(
      loadRecap(TOKEN, "ar", { apiUrl: "http://api.test", fetch: a.fetch }),
    ).resolves.toEqual({
      kind: "ok",
      recap: RECAP,
    });
    expect(String(a.calls[0]?.[0])).toBe(`http://api.test/recap/${TOKEN}?lang=ar`);
  });

  it("maps 404 and 410, and never calls the API for a malformed token", async () => {
    const gone = api(new Response(null, { status: 410 }));
    const missing = api(new Response(null, { status: 404 }));
    const opts = (a: ReturnType<typeof api>) => ({ apiUrl: "http://api.test", fetch: a.fetch });
    expect(await loadRecap(TOKEN, "en", opts(gone))).toEqual({ kind: "expired" });
    expect(await loadRecap(TOKEN, "en", opts(missing))).toEqual({ kind: "missing" });
    const never = api(Response.json(RECAP));
    expect(await loadRecap("../catalog", "en", opts(never))).toEqual({ kind: "missing" });
    expect(never.calls).toHaveLength(0);
  });

  it("reports an error for a bad body, a server error or no network", async () => {
    const opts = (fetch: typeof globalThis.fetch) => ({ apiUrl: "http://api.test", fetch });
    expect(await loadRecap(TOKEN, "en", opts(api(Response.json({ nope: 1 })).fetch))).toEqual({
      kind: "error",
    });
    expect(
      await loadRecap(TOKEN, "en", opts(api(new Response(null, { status: 500 })).fetch)),
    ).toEqual({ kind: "error" });
    const down = vi.fn(async () => {
      throw new TypeError("fetch failed");
    }) as unknown as typeof globalThis.fetch;
    expect(await loadRecap(TOKEN, "en", opts(down))).toEqual({ kind: "error" });
  });
});
