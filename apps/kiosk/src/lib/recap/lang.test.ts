import { describe, expect, it } from "vitest";
import { pickRecapLang, recapLangFromHeader } from "./lang";

describe("pickRecapLang", () => {
  it("prefers a valid ?lang", () => {
    expect(pickRecapLang("ar", "en-GB")).toBe("ar");
    expect(pickRecapLang("en", "ar-AE")).toBe("en");
  });

  it("falls back to Accept-Language, honouring q values", () => {
    expect(pickRecapLang(null, "ar-AE,ar;q=0.9,en;q=0.8")).toBe("ar");
    expect(pickRecapLang("fr", "fr-FR,en;q=0.5,ar;q=0.9")).toBe("ar");
    expect(pickRecapLang(null, "de, en;q=0")).toBe("en");
  });

  it("defaults to English", () => {
    expect(pickRecapLang(null, null)).toBe("en");
    expect(pickRecapLang("xx", "fr")).toBe("en");
    expect(recapLangFromHeader("nope")).toBe("en");
  });
});
