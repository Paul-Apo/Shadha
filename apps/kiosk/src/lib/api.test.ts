import { describe, expect, it, vi } from "vitest";
import { createApi } from "./api";

const ID = "6f1c2b9e-3a4d-4e5f-8a7b-1c2d3e4f5a6b";

function apiWith(response: Response | Error) {
  const fetch = vi.fn(async () => {
    if (response instanceof Error) throw response;
    return response;
  });
  const onReachability = vi.fn();
  const onUnpaired = vi.fn();
  const api = createApi({
    fetch: fetch as unknown as typeof globalThis.fetch,
    hooks: { onReachability, onUnpaired },
  });
  return { api, fetch, onReachability, onUnpaired };
}

describe("kiosk API client", () => {
  it("parses responses with the shared schemas", async () => {
    const item = {
      id: ID,
      name: "SAMPLE oud",
      category: "oud",
      strength: "strong",
      occasions: [],
      price_aed: 120,
      maker_id: ID,
    };
    const { api, fetch, onReachability } = apiWith(Response.json([item]));
    const result = await api.catalogIndex("ar");
    expect(result).toEqual({ ok: true, data: [item] });
    expect(fetch).toHaveBeenCalledWith("/api/k/catalog/index?lang=ar", expect.anything());
    expect(onReachability).toHaveBeenCalledWith(true);
  });

  it("reports a response that doesn't match the schema as invalid", async () => {
    const { api } = apiWith(Response.json([{ id: "nope" }]));
    expect(await api.catalogIndex("en")).toEqual({ ok: false, error: { kind: "invalid" } });
  });

  it("reports network failures and gateway errors as offline", async () => {
    const down = apiWith(new TypeError("fetch failed"));
    expect(await down.api.catalogIndex("en")).toEqual({ ok: false, error: { kind: "offline" } });
    expect(down.onReachability).toHaveBeenCalledWith(false);

    const gateway = apiWith(new Response("", { status: 502 }));
    expect(await gateway.api.catalogIndex("en")).toEqual({ ok: false, error: { kind: "offline" } });
  });

  it("passes on the API's error code and flags an unpaired screen", async () => {
    const body = { error: { code: "unpaired", message: "x", request_id: "r" } };
    const { api, onUnpaired } = apiWith(Response.json(body, { status: 401 }));
    expect(await api.catalogIndex("en")).toEqual({
      ok: false,
      error: { kind: "http", status: 401, code: "unpaired" },
    });
    expect(onUnpaired).toHaveBeenCalledOnce();
  });

  it("sends JSON bodies and accepts 204 replies", async () => {
    const { api, fetch } = apiWith(new Response(null, { status: 204 }));
    expect(await api.endSession(ID)).toEqual({ ok: true, data: undefined });
    expect(fetch).toHaveBeenCalledWith(
      `/api/k/sessions/${ID}/end`,
      expect.objectContaining({ method: "POST" }),
    );

    await api.recordEvent({ sessionId: ID, type: "product_viewed", productId: ID });
    const [, init] = fetch.mock.calls[1] as unknown as [string, RequestInit];
    expect(init.headers).toMatchObject({ "content-type": "application/json" });
    expect(JSON.parse(init.body as string)).toEqual({
      sessionId: ID,
      type: "product_viewed",
      productId: ID,
    });
  });
});
