import type { Language } from "./session.js";

/** Picks the text for a language, falling back to English when the Arabic is empty. */
export function localise(en: string, ar: string, lang: Language): string {
  return lang === "ar" && ar.trim() !== "" ? ar : en;
}
