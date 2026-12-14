import { detectLanguage, looksLikeGlossaryEcho, type Language } from "@shada/shared";

export type LanguageSource = "manual" | "auto" | "request";

/** Only a direct request can override an established choice. A product name isn't a request. */
export function languageChoice(
  raw: string,
  source: LanguageSource | null,
): { language: Language; source: LanguageSource } | null {
  const text = raw
    .toLowerCase()
    .normalize("NFKC")
    .replace(/[\u064b-\u065f]/gu, "")
    .replace(/[إأآ]/gu, "ا")
    .replace(/[.,!؟?،]+/gu, " ")
    .trim()
    .replace(/\s+/gu, " ");
  if (!text || looksLikeGlossaryEcho(raw)) return null;
  const command = text
    .replace(/^(?:(?:can|could|would|will) you |please |ممكن |لو سمحت |من فضلك )+/u, "")
    .replace(/ (?:please|لو سمحت|من فضلك)$/u, "");
  const match = command.match(
    /^(?:(?:let['’]s |we )?(?:switch|change|speak|talk|reply|respond|continue|answer|use|keep going|i prefer|i want|i would like)(?: (?:the |your )?language)?(?: to me)?(?: in| to| back to)? |(?:تكلم|نتكلم|تكلمي|تحدث|تحدثي|كلمني|كلميني|جاوب|جاوبيني|رد|ردي|خلنا نتكلم|كمل|كملي|حول|حولوا|غير|غيري)(?: اللغة)?(?: الى| ب)? ?)?(english|arabic|ب?العربي[ةه]?|عربي|ب?الان[جقغ]ليزي[ةه]?|ان[جقغ]ليزي)$/u,
  )?.[1];
  if (match)
    return { language: /english|ان[جقغ]ليزي/u.test(match) ? "en" : "ar", source: "request" };
  if (source !== null) return null;
  if (/^(?:hello|hi|hey|morning|thanks|yes|no)$/u.test(text))
    return { language: "en", source: "auto" };
  if (/^(?:هلا|مرحبا|السلام عليكم|اهلين|اهلا|شكرا|نعم)$/u.test(text))
    return { language: "ar", source: "auto" };
  const language = detectLanguage(raw);
  if (!language) return null;
  const words = text.match(language === "ar" ? /[ء-ي]+/gu : /[a-z]+/gu) ?? [];
  if (
    words.length < 2 ||
    /^(?:sample )?(?:عود|بخور|دخون|عطر|مخمرية|oud|attar|bakhoor|dukhoon|al dhafra)$/u.test(text)
  )
    return null;
  return { language, source: "auto" };
}
