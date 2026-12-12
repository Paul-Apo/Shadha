import { describe, expect, it } from "vitest";
import { detectArabic, mayChangeLanguage } from "./language-choice";

const free = { lock: null, chosenByVisitor: false };

describe("mayChangeLanguage", () => {
  it("lets detection switch the language when nobody has chosen", () => {
    expect(mayChangeLanguage("ar", "auto", free)).toBe(true);
  });

  it("the visitor's own tap beats detection", () => {
    expect(mayChangeLanguage("ar", "auto", { lock: null, chosenByVisitor: true })).toBe(false);
    expect(mayChangeLanguage("en", "manual", { lock: null, chosenByVisitor: true })).toBe(true);
  });

  it("the operator lock beats both the tap and detection", () => {
    const locked = { lock: "en" as const, chosenByVisitor: false };
    expect(mayChangeLanguage("ar", "manual", locked)).toBe(false);
    expect(mayChangeLanguage("ar", "auto", locked)).toBe(false);
    expect(mayChangeLanguage("en", "manual", locked)).toBe(true);
  });
});

describe("detectArabic", () => {
  it.each([
    ["شحالك، عندكم بخور؟", true],
    ["أبي هدية لأمي", true],
    ["What is bakhoor?", false],
    ["ok", false],
    ["Do you have عود oud perfume for my mother", false],
    ["عندكم oud؟ أبي واحد قوي", true],
  ])("%s → %s", (text, arabic) => {
    expect(detectArabic(text)).toBe(arabic);
  });
});
