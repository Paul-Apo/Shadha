import { describe, expect, it } from "vitest";
import { localise } from "./localise.js";

describe("localise", () => {
  it("returns English for en", () => {
    expect(localise("Hello", "مرحبا", "en")).toBe("Hello");
  });

  it("returns Arabic for ar", () => {
    expect(localise("Hello", "مرحبا", "ar")).toBe("مرحبا");
  });

  it("falls back to English when the Arabic is empty or blank", () => {
    expect(localise("Hello", "", "ar")).toBe("Hello");
    expect(localise("Hello", "   ", "ar")).toBe("Hello");
  });
});
