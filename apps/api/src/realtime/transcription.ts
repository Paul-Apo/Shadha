import type { Language } from "@shada/shared";

/**
 * Souq words the transcriber should expect. The model takes them as a prompt (the
 * `keywords` field isn't supported by the transcription models we use).
 */
export const SOUQ_GLOSSARY = {
  ar: "بخور، دخون، مخمرية، عود، عطر، مزاينة، الظفرة، مجاهيم، أصايل، شداد، سدو، حياك الله، شحالك، هلا والله.",
  en: "Bakhoor, dukhoon, mukhammariyya, oud, attar, Al Dhafra, Mazayina, majaheem, asayel, shadad, sadu. Hala wallah, hayyak Allah, shhalak.",
} as const satisfies Record<Language, string>;

/**
 * Transcription settings for a visit. Arabic visits pin the language, which helps with
 * Emirati dialect. English visits leave it open, so Arabic speech is still written in
 * Arabic and the kiosk can switch the screen to Arabic.
 */
export function transcriptionSettings(language: Language, model: string) {
  return {
    model,
    ...(language === "ar" && { language: "ar" }),
    prompt: SOUQ_GLOSSARY[language],
  };
}
