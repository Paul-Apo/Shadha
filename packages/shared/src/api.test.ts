import { describe, expect, it } from "vitest";
import { productSearchQuerySchema, shorten } from "./api.js";

describe("productSearchQuerySchema", () => {
  it("defaults to English and coerces the price", () => {
    expect(productSearchQuerySchema.parse({ max_price: "100" })).toEqual({
      lang: "en",
      max_price: 100,
    });
  });

  it("rejects unknown categories, languages and negative prices", () => {
    expect(productSearchQuerySchema.safeParse({ category: "candle" }).success).toBe(false);
    expect(productSearchQuerySchema.safeParse({ lang: "fr" }).success).toBe(false);
    expect(productSearchQuerySchema.safeParse({ max_price: "-1" }).success).toBe(false);
  });

  it("rejects an over-long search", () => {
    expect(productSearchQuerySchema.safeParse({ q: "x".repeat(101) }).success).toBe(false);
  });
});

describe("shorten", () => {
  it("leaves short text alone", () => {
    expect(shorten("  A short  line. ")).toBe("A short line.");
  });

  it("cuts long text at a word boundary and adds an ellipsis", () => {
    const result = shorten("word ".repeat(50), 40);
    expect(result.length).toBeLessThanOrEqual(40);
    expect(result.endsWith("word…")).toBe(true);
  });
});
