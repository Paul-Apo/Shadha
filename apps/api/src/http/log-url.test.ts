import { describe, expect, it } from "vitest";
import { logSafeUrl } from "./log-url.js";

const TOKEN = "ab".repeat(16);

describe("logSafeUrl", () => {
  it("masks recap tokens", () => {
    expect(logSafeUrl(`/recap/${TOKEN}`)).toBe("/recap/:token");
    expect(logSafeUrl(`/r/${TOKEN}/reorder/00000000-0000-4000-a000-00000000000a`)).toBe(
      "/r/:token/reorder/00000000-0000-4000-a000-00000000000a",
    );
  });

  it("drops the query string", () => {
    expect(logSafeUrl(`/recap/${TOKEN}?lang=ar`)).toBe("/recap/:token");
    expect(logSafeUrl("/products?q=something+personal&lang=en")).toBe("/products");
  });

  it("leaves other paths alone", () => {
    expect(logSafeUrl("/health")).toBe("/health");
    expect(logSafeUrl("/sessions/00000000-0000-4000-8000-000000000001/end")).toBe(
      "/sessions/00000000-0000-4000-8000-000000000001/end",
    );
  });
});
