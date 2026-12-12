import { describe, expect, it } from "vitest";
import { SOUQ_GLOSSARY, looksLikeGlossaryEcho } from "./glossary.js";

describe("looksLikeGlossaryEcho", () => {
  it("spots the glossary read back in either language", () => {
    expect(looksLikeGlossaryEcho(SOUQ_GLOSSARY.en)).toBe(true);
    expect(looksLikeGlossaryEcho(SOUQ_GLOSSARY.ar)).toBe(true);
    expect(looksLikeGlossaryEcho("Bakhoor, dukhoon, mukhammariyya, oud, attar, Al Dhafra")).toBe(
      true,
    );
  });

  it("lets real questions through, even ones that use souq words", () => {
    expect(looksLikeGlossaryEcho("What is the difference between bakhoor and oud?")).toBe(false);
    expect(looksLikeGlossaryEcho("هلا والله، عندكم بخور للبيت؟")).toBe(false);
    expect(looksLikeGlossaryEcho("oud")).toBe(false);
    expect(looksLikeGlossaryEcho("")).toBe(false);
  });
});
