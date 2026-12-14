import { describe, expect, it } from "vitest";
import { matchProxyRoute } from "./proxy-routes";

const ID = "6f1c2b9e-3a4d-4e5f-8a7b-1c2d3e4f5a6b";

describe("matchProxyRoute", () => {
  it.each([
    ["GET", `catalog/index`],
    ["GET", `products`],
    ["GET", `products/${ID}`],
    ["GET", `makers/${ID}`],
    ["POST", `sessions`],
    ["PATCH", `sessions/${ID}`],
    ["POST", `sessions/${ID}/end`],
    ["POST", `sessions/${ID}/trials`],
    ["POST", `sessions/${ID}/checkout`],
    ["POST", `events`],
    ["GET", `realtime/health`],
    ["POST", `realtime/session`],
    ["POST", `realtime/language`],
    ["POST", `realtime/usage`],
    ["POST", `chat/text`],
    ["POST", `tools/search_products`],
    ["POST", `tools/get_product`],
    ["POST", `tools/get_maker`],
  ])("allows %s %s", (method, path) => {
    expect(matchProxyRoute(method, path.split("/"))).not.toBeNull();
  });

  it.each([
    ["POST", `catalog/index`],
    ["GET", `sessions`],
    ["GET", `openapi.json`],
    ["GET", `health`],
    ["GET", `r/abc/reorder/${ID}`],
    ["GET", `products/${ID}/extra`],
    ["GET", `products/${ID}%2F..`],
    ["GET", ``],
  ])("refuses %s %s", (method, path) => {
    expect(matchProxyRoute(method, path.split("/"))).toBeNull();
  });
});
