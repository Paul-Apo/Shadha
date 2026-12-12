import { SOUQ_GLOSSARY, type Language } from "@shada/shared";

/**
 * Transcription settings for a visit. Arabic visits pin the language, which helps with
 * Emirati dialect. English visits leave it open, so Arabic speech is still written in
 * Arabic and the kiosk can switch the screen to Arabic. The souq glossary goes in as a
 * prompt (the `keywords` field isn't supported by the transcription models we use).
 */
export function transcriptionSettings(language: Language, model: string) {
  return {
    model,
    ...(language === "ar" && { language: "ar" }),
    prompt: SOUQ_GLOSSARY[language],
  };
}
