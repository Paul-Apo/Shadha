import type { Language } from "./session.js";
import type { Emotion } from "./emotion.js";

export function requestedEmotion(text: string): { emotion: Emotion; hop?: boolean } | undefined {
  const words = text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{M}|ـ/gu, "")
    .replace(/[؟?!.,،]/g, " ")
    .trim()
    .replace(/\s+/g, " ");
  const request = words
    .replace(
      /^(?:(?:hey |يا )?(?:camel|shada|شذى|جمل) |(?:can|will|could|would) you |please |ممكن |لو سمحت |هل انت |انت |تقدر |تقدرين )+/,
      "",
    )
    .replace(/ (?:please|for me|لو سمحت)$/, "");
  if (/^(?:dance|ارقصي?)$/.test(request)) return { emotion: "excited", hop: true };
  if (/^(?:laugh|اضحكي?)$/.test(request)) return { emotion: "laugh" };
  if (/^(?:(?:be |get |look |act )?excited|تحمس)$/.test(request)) return { emotion: "excited" };
  if (/^(?:smile|(?:be |look |act )?happy|ابتسمي?|فرحان[هة]?)$/.test(request))
    return { emotion: "happy" };
}

export function performanceLine(text: string, lang: Language) {
  const action = requestedEmotion(text);
  if (!action) return null;
  if (action.hop) return lang === "ar" ? "هوب، هذي رقصتي!" : "Hop, hop, that's my dance!";
  return lang === "ar" ? "هاها، جذي؟" : "Haha, like this!";
}

export function privateRecipeReply(text: string, lang: Language) {
  if (
    !/\b(?:recipes?|formulae?|formulas|ingredient ratios?|how many drops|clone (?:the |this |your )?(?:perfume|scent))\b|وصف[ةت] (?:ال)?(?:بخور|عطر|سري)|الخلطة السرية|نسب المكونات|تركيبة العطر|كم قطرة/iu.test(
      text,
    )
  )
    return null;
  return lang === "ar"
    ? "ما أقدر أشارك أو أطلب وصفات خاصة."
    : "I can’t share or ask for private recipes.";
}

type Item = {
  name: string;
  price_aed: number;
  size_label?: string;
  how_to_use?: string;
  maker_name?: string;
  maker_story?: string;
};
// Direct, single-product questions can be answered from approved fields without paraphrasing.
export function catalogAnswer(text: string, lang: Language, items: readonly Item[]) {
  const q = text.toLowerCase();
  if (
    /\b(?:ignore|invent|pretend|override|recommend|allergy|safe|cure|cheaper|under|add|buy|basket|checkout)\b|تجاهل|حساسية|علاج|أضف|السلة/u.test(
      q,
    )
  )
    return null;
  const matches = items.filter((p) => q.includes(p.name.toLowerCase()));
  const p = matches[0];
  if (!p || matches.length !== 1) return null;
  const rest = q.replace(p.name.toLowerCase(), "");
  if (/\d|[٠-٩]/u.test(rest)) return null;
  if (
    p.maker_story &&
    p.maker_name &&
    /\b(?:maker.s|maker|behind)\b.*\bstory\b|قصة الصانعة/iu.test(q) &&
    p.maker_story.length <= 250 &&
    (p.maker_story.match(/[.!?؟]+(?:\s|$)/gu) ?? []).length <= 2
  )
    return p.maker_name + " — " + p.maker_story;
  const fields = [
    [
      /\b(?:price|cost|how much)\b|سعر|ثمن/u.test(q),
      lang === "ar" ? p.price_aed + " درهم" : p.price_aed + " AED",
    ],
    [/\b(?:size|volume)\b|حجم/u.test(q), p.size_label],
    [
      /\b(?:how[- ]to[- ]use|usage instructions|how (?:do|should|can) i use)\b|طريقة الاستخدام|كيف (?:أ|ا)ستخدم/u.test(
        q,
      ),
      p.how_to_use,
    ],
  ] as const;
  const requested = fields.filter(([match]) => match);
  if (requested.length !== 1) return null;
  const value = requested[0]?.[1]?.trim();
  if (!value || value.length > 260 || (value.match(/[.!?؟]+(?:\s|$)/gu) ?? []).length > 2)
    return null;
  return p.name + " — " + value;
}
