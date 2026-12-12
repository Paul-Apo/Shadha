import { describe, expect, it } from "vitest";
import { SOUQ_GLOSSARY } from "./glossary.js";
import { detectLanguage } from "./language-detect.js";

describe("detectLanguage", () => {
  it("reads Arabic and English questions", () => {
    expect(detectLanguage("شو هو البخور؟")).toBe("ar");
    expect(detectLanguage("هلا والله، شحالك؟")).toBe("ar");
    expect(detectLanguage("What is bakhoor?")).toBe("en");
    expect(detectLanguage("Where do I pay?")).toBe("en");
  });

  it("follows the main language when the other one appears inside it", () => {
    expect(detectLanguage("أبي أرسلها على WhatsApp")).toBe("ar");
    expect(detectLanguage("Is the oud from الظفرة really strong?")).toBe("en");
  });

  it("returns nothing for too little text or a glossary echo", () => {
    expect(detectLanguage("OK")).toBeNull();
    expect(detectLanguage("WhatsApp")).toBeNull();
    expect(detectLanguage("هلا")).toBe("ar");
    expect(detectLanguage("")).toBeNull();
    expect(detectLanguage("…")).toBeNull();
    expect(detectLanguage(SOUQ_GLOSSARY.en)).toBeNull();
    expect(detectLanguage(SOUQ_GLOSSARY.ar)).toBeNull();
  });
});
