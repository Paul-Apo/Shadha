import type { KioskContextValue } from "@/components/kiosk/KioskProvider";
import { translate } from "@/i18n";

// Resolve a clear product request from the visible kiosk context, including touch navigation.
export function directTrial(
  text: string,
  { store, visit }: KioskContextValue,
): Promise<string> | null {
  const s = store.getState();
  const q = text
    .toLowerCase()
    .replace(/’/g, "'")
    .replace(/[\u064b-\u065f]/gu, "")
    .replace(/[^\p{L}\p{N}']+/gu, " ")
    .trim();
  if (
    !s.sessionId ||
    /\b(?:don't|dont|not|never|no|stop|cancel|if|why|did|already|avoid|without|recipe|ingredients|payment|paid|order|problem|refund)\b|(?:^| )(?:لا|ما|دفعت|وصفة|طلبية)(?: |$)/u.test(
      q,
    )
  )
    return null;
  const notify =
    /^(?:hey |please |shada |can you |could you |would you |i want you to )*(?:notify|alert|ping|inform|let(?= .+ know)|send (?:a |an )?(?:notification|alert) to) (?:the |my |your )?(?:maker|seller|operator|her|him|them|stall owner)(?: know)?(?: please| now| again| for me)?$/.test(
      q,
    );
  const tryIt =
    /\b(?:can i|could i|may i|can we|i want to|i wanna|i would like to|i'd like to|let me|we want to) (?:please )?(?:try|test|sample|smell|sniff)\b|(?:أبغي|ابغي|أريد|اريد|ممكن|ودي) (?:أ|ا)(?:جرب|شم)/u.test(
      q,
    );
  const arabicNotify =
    /^(?:ممكن )?(?:بلغ|خبر|نبه|أبلغ) (?:الصانع|الصانعة|البائع|البائعة|صاحب المحل)$/.test(q);
  if (!notify && !tryIt && !arabicNotify) return null;
  const items = s.catalog[s.language] ?? [];
  const named = items.filter((p) => (" " + q + " ").includes(" " + p.name.toLowerCase() + " "));
  const reference =
    notify ||
    arabicNotify ||
    / (?:it|this|that|this one|that one|this product|this perfume|this scent|the product)(?: please| now)?$|(?:جرب|شم)(?:ه|ها| هذا| هذه| هالمنتج)$/u.test(
      q,
    );
  const visible =
    s.view.name === "product"
      ? s.view.productId
      : s.view.name === "conversation" && !s.view.suggestion && s.picks.length === 1
        ? s.picks[0]
        : undefined;
  const id =
    named.length === 1
      ? named[0]?.id
      : named.length === 0 && reference && !s.basketOpen
        ? visible
        : undefined;
  if (!id) {
    if (!notify && !arabicNotify) return null;
    return Promise.resolve(
      s.language === "ar" ? "أي منتج تبغون تجربونه؟" : "Which product would you like to try?",
    );
  }
  const already = s.trials[id] === "sent";
  s.setView({
    name: "product",
    productId: id,
    from: s.view.name === "product" ? s.view.from : { name: "conversation" },
  });
  return visit.requestTrial(id).then((ok) => {
    if (ok && already)
      return s.language === "ar"
        ? "سبق وأرسلت طلب التجربة. تفضّل عند طاولة الصانع."
        : "I already sent that trial request. Please head to the counter.";
    return translate(s.language, ok ? "trial.sent" : "trial.failed");
  });
}
