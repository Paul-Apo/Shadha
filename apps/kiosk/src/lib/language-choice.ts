import { isLocale, type Locale } from "./locale";

/**
 * Operator language lock: NEXT_PUBLIC_LANGUAGE_LOCK=en|ar keeps every visit in one language
 * and hides the toggle. Config for now; the operator panel will set it later.
 */
export const LANGUAGE_LOCK: Locale | null = isLocale(process.env.NEXT_PUBLIC_LANGUAGE_LOCK)
  ? process.env.NEXT_PUBLIC_LANGUAGE_LOCK
  : null;

export type LanguageSource = "manual" | "auto";

/**
 * Whether a language change may happen. Priority: the operator lock, then the visitor's
 * own tap on the toggle, then what we detect from what they said or typed.
 */
export function mayChangeLanguage(
  to: Locale,
  source: LanguageSource,
  { lock, chosenByVisitor }: { lock: Locale | null; chosenByVisitor: boolean },
): boolean {
  if (lock) return to === lock;
  if (source === "manual") return true;
  return !chosenByVisitor;
}

const ARABIC_LETTERS = /[ء-ي]/g;
const LATIN_LETTERS = /[A-Za-z]/g;

/**
 * Arabic when most letters in what the visitor said are Arabic. Only Arabic is detected:
 * a visit never switches back to English by itself, since English words (brand names,
 * "WhatsApp") often appear inside Arabic speech.
 */
export function detectArabic(transcript: string): boolean {
  const arabic = transcript.match(ARABIC_LETTERS)?.length ?? 0;
  const latin = transcript.match(LATIN_LETTERS)?.length ?? 0;
  return arabic >= 3 && arabic > latin;
}
