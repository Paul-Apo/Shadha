import { SOUQ_GLOSSARY } from "@shada/shared";
import { describe, expect, it } from "vitest";
import { transcriptionSettings } from "./transcription.js";

describe("transcriptionSettings", () => {
  it("leaves the language open in both visits, so either language is heard", () => {
    expect(transcriptionSettings("ar", "m")).not.toHaveProperty("language");
    expect(transcriptionSettings("en", "m")).not.toHaveProperty("language");
  });

  it("sends the souq glossary of the visit's language", () => {
    expect(transcriptionSettings("ar", "m")).toEqual({ model: "m", prompt: SOUQ_GLOSSARY.ar });
    expect(transcriptionSettings("en", "m")).toEqual({ model: "m", prompt: SOUQ_GLOSSARY.en });
  });

  it("includes the souq and greeting words in the Arabic glossary", () => {
    for (const word of ["بخور", "دخون", "مخمرية", "مزاينة", "الظفرة", "سدو", "هلا والله"]) {
      expect(SOUQ_GLOSSARY.ar).toContain(word);
    }
  });
});
