import { describe, expect, it } from "vitest";
import { SOUQ_GLOSSARY } from "@shada/shared";
import { transcriptionSettings } from "./transcription.js";

describe("transcriptionSettings", () => {
  it("pins Arabic for Arabic visits and passes the Arabic glossary", () => {
    expect(transcriptionSettings("ar", "m")).toEqual({
      model: "m",
      language: "ar",
      prompt: SOUQ_GLOSSARY.ar,
    });
  });

  it("leaves the language open for English visits, so Arabic speech is still detected", () => {
    const settings = transcriptionSettings("en", "m");
    expect(settings).not.toHaveProperty("language");
    expect(settings.prompt).toBe(SOUQ_GLOSSARY.en);
  });

  it("includes the souq and greeting words in the Arabic glossary", () => {
    for (const word of ["بخور", "دخون", "مخمرية", "مزاينة", "الظفرة", "سدو", "هلا والله"]) {
      expect(SOUQ_GLOSSARY.ar).toContain(word);
    }
  });
});
