import type { Language } from "./session.js";

/**
 * Souq words the voice transcriber should expect, passed to it as a prompt.
 * Transcribers sometimes echo their prompt when they hear only noise, so the kiosk
 * also uses this list to spot an echo (see looksLikeGlossaryEcho).
 */
export const SOUQ_GLOSSARY = {
  ar: "بخور، دخون، مخمرية، عود، عطر، مزاينة، الظفرة، مجاهيم، أصايل، شداد، سدو، حياك الله، شحالك، هلا والله.",
  en: "Bakhoor, dukhoon, mukhammariyya, oud, attar, Al Dhafra, Mazayina, majaheem, asayel, shadad, sadu. Hala wallah, hayyak Allah, shhalak.",
} as const satisfies Record<Language, string>;

const words = (text: string) =>
  text
    .toLocaleLowerCase()
    .split(/[\s\p{P}]+/u)
    .filter(Boolean);

const GLOSSARY_WORDS = new Set([...words(SOUQ_GLOSSARY.ar), ...words(SOUQ_GLOSSARY.en)]);

/**
 * True when a transcript is mostly the glossary read back: a list of five or more souq
 * words with almost nothing else. A real question names one or two of them.
 */
export function looksLikeGlossaryEcho(transcript: string): boolean {
  const heard = words(transcript);
  if (heard.length < 5) return false;
  const matches = heard.filter((word) => GLOSSARY_WORDS.has(word)).length;
  return matches >= 5 && matches / heard.length >= 0.6;
}
