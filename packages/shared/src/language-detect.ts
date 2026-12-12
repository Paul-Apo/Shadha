import { looksLikeGlossaryEcho } from "./glossary.js";
import type { Language } from "./session.js";

const ARABIC_LETTERS = /[ء-يٱ-ۓ]/g;
const LATIN_WORDS = /\b[A-Za-z]{2,}\b/g;
const LATIN_LETTERS = /[A-Za-z]/g;

/**
 * The language a visitor spoke or typed, read from the script of the text: the speech
 * model writes Arabic speech in Arabic letters and English in Latin ones. Returns null
 * when there is too little to go on (a word or two, a brand name, a glossary echo), so a
 * stray "OK" or "WhatsApp" never flips the screen.
 */
export function detectLanguage(text: string): Language | null {
  if (looksLikeGlossaryEcho(text)) return null;
  const arabic = text.match(ARABIC_LETTERS)?.length ?? 0;
  const latin = text.match(LATIN_LETTERS)?.length ?? 0;
  if (arabic >= 3 && arabic > latin) return "ar";
  const latinWords = text.match(LATIN_WORDS)?.length ?? 0;
  if (latinWords >= 2 && latin >= 6 && latin > arabic * 2) return "en";
  return null;
}
