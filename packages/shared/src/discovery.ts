import type { ProductSummary } from "./api.js";
import type { Language } from "./session.js";
import { productStory, scentPicks } from "./story.js";

/** The kiosk has already asked the opener before the first visitor answer. */
export const MAX_FOLLOW_UPS = 2;

/** Shared by text and speech. A tool call is never another visitor turn. */
export const DISCOVERY_COMPLETE =
  "Discovery is over for this visit. No more questions about the visitor, no requests for more detail. Use what they already said. If there is a genuine match, take the lead now: silently set the excited face, show one available product with narrate=true and tell its documented history. Then pause without a question. Leave price and maker to the card unless asked. If nothing fits, acknowledge their answer and let them browse in peace. Respect refusals and answer direct requests first. Never repeat a pitch.";

export function endDiscoveryEvent() {
  return {
    type: "conversation.item.create",
    item: {
      type: "message",
      role: "system",
      content: [{ type: "input_text", text: DISCOVERY_COMPLETE }],
    },
  };
}

export function quietReply(text: string, lang: Language) {
  const answer = text
    .trim()
    .toLowerCase()
    .replace(/[.!?؟،,]+$/u, "");
  if (
    !/^(?:i don['’]?t know|not sure|i['’]?m not sure|no idea|nothing|stop asking(?: me)?(?: questions)?|(?:i['’]m )?just (?:looking|browsing)|no(?:,? thanks)?|ما أدري|ما ادري|مدري|مادري|بس أتفرج|لا شكرا|لا شكراً|خلاص)$/u.test(
      answer,
    )
  )
    return null;
  return lang === "ar"
    ? "خذوا راحتكم، كل شي موجود على الشاشة."
    : "Take your time. You can browse everything on screen.";
}

// Only complete, unambiguous requests qualify. Extra preferences, exclusions,
// price ceilings and earlier context must be handled together by the model.
type PickItem = Pick<
  ProductSummary,
  | "id"
  | "name"
  | "category"
  | "in_stock"
  | "strength"
  | "occasions"
  | "maker_name"
  | "price_aed"
  | "story"
  | "featured"
> & { description?: string; short_description?: string };
export function clearMatch(text: string, lang: Language, items: readonly PickItem[]) {
  const q = text
    .toLowerCase()
    .trim()
    .replace(/[.!?؟]+$/u, "");
  const gift =
    /^(?:(?:i (?:need|want)|i['’]m looking for|show me|find me) )?(?:a )?(?:gift|present) for my (?:mother|mom|mum)$|^(?:(?:أبي|أبغي|ابي|ابغي) )?هدية (?:لأمي|لامي|للوالدة)$/u.test(
      q,
    );
  const home =
    /^(?:i (?:love|enjoy|like) )?(?:hosting|welcoming|entertaining) (?:friends|guests)(?: at home)?$|^(?:أحب |احب )?استقبال الضيوف(?: في البيت)?$/u.test(
      q,
    );
  if (!gift && !home) return null;
  const occasion = gift ? "gift" : "home";
  for (const p of scentPicks(items)) {
    if (!p.occasions.includes(occasion)) continue;
    const story = productStory(p.story, p.description ?? p.short_description);
    if (!story) continue;
    const reply = lang === "ar" ? `حكاية ${p.name} — ${story}` : `${p.name} — ${story}`;
    return {
      reply,
      show: { name: "show", arguments: { view: "picks", ids: [p.id], narrate: true } },
    };
  }
  return null;
}
