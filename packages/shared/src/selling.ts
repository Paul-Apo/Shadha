import type { ProductSummary } from "./api.js";
import { productStory } from "./story.js";
import type { Language } from "./session.js";

type PickItem = Pick<
  ProductSummary,
  "name" | "maker_id" | "in_stock" | "featured" | "featured_note"
>;
const pairing =
  /\b(?:pair(?:s|ing)? (?:it |this )?with|go(?:es)? (?:well )?with|complement(?:s|ary)?)\b|يناسب مع|يمشي مع|ينفع مع|يكمل/iu;
export function pairingRequest(text: string) {
  return pairing.test(text);
}

// A common price, category or occasion is not evidence that two scents go together.
// Only repeat a maker's own pairing when they explicitly name the other product.
export function pairingReply(
  text: string,
  lang: Language,
  items: readonly PickItem[],
  alreadyOffered: boolean,
) {
  if (!pairingRequest(text)) return null;
  const ar = lang === "ar";
  if (alreadyOffered)
    return ar ? "خلّنا نكتفي بالمختارات اللي شفناها." : "Let's stick with what we've already seen.";
  const named = items.filter((p) => text.toLowerCase().includes(p.name.toLowerCase()));
  const source = named.length === 1 ? named[0] : undefined;
  const match =
    source &&
    items.find(
      (p) =>
        p !== source &&
        p.maker_id === source.maker_id &&
        p.in_stock &&
        p.featured &&
        p.featured_note?.toLowerCase().includes(source.name.toLowerCase()) &&
        /^(pairs well with|pair with|goes well with|يناسب مع|يمشي مع) /iu.test(p.featured_note),
    );
  if (!match)
    return ar
      ? "ما عندي اقتراح مؤكد من الصانع لهالمنتج."
      : "I don't have a pairing from the maker for this one.";
  return match.name + " — " + match.featured_note;
}

// Return the same compact, approved facts to the guide that the screen actually shows.
export function shownPicks(
  ids: readonly string[],
  catalog: readonly Pick<
    ProductSummary,
    "id" | "name" | "in_stock" | "strength" | "price_aed" | "maker_name" | "story"
  >[],
) {
  const items = [...new Set(ids)].flatMap((id) =>
    catalog.filter((item) => item.id === id && item.in_stock),
  );
  if (items.length !== new Set(ids).size) return null;
  return items.map(({ name, strength, price_aed, maker_name, story }) => ({
    story: productStory(story),
    name,
    strength,
    price_aed,
    maker_name,
  }));
}

// Handle unambiguous requests with an exclusive AED ceiling locally. Leave
// comparisons, other currencies and finer preferences to the conversational tools.
export function budgetRequest(raw: string) {
  const text = raw.toLowerCase().replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632));
  if (!/^(?:please )?(?:show|find|suggest|recommend)\b|^(?:اعرض|اقترح|رشح|دور)/iu.test(text.trim()))
    return null;
  const match =
    /(?:\bunder\b|\bbelow\b|أقل من|اقل من)\s*(?:(aed)\s*)?(\d+(?:\.\d+)?)(?![\d.,]\d)\s*(aed\b|درهم)?/u.exec(
      text,
    );
  if (!match?.[2] || (!match[1] && !match[3])) return null;
  // Only short, self-contained requests are safe to filter locally. Leave any extra
  // detail (recipient, routine, preference, exclusion) to the conversation.
  const request = text.replace(match[0], "");
  const words = request.split(/[\s.,!?،؟]+/u).filter(Boolean);
  if (
    words.some(
      (word) =>
        !/^(?:please|show|find|suggest|recommend|me|a|an|one|two|three|[123]|soft|strong|medium|gifts?|home|for|the|scents?|fragrances?|and|both|اعرض|اقترح|رشح|دور|لي|عطور|هدية|هديه|هدايا|للبيت|للمنزل|ناعم|قوي|متوسط|واحد|ثلاث)$/u.test(
          word,
        ),
    )
  )
    return null;
  const gift = /\bgifts?\b|هدية|هديه|هدايا/.test(text);
  const home = /\bhome\b|للبيت|للمنزل/.test(text);
  const scents = /\b(?:scents?|fragrances?)\b|عطور/.test(text);
  if ((!gift && !home && !scents) || (gift && home)) return null;
  const strength = /\bsoft\b|ناعم/.test(text)
    ? "soft"
    : /\bstrong\b|قوي/.test(text)
      ? "strong"
      : /\bmedium\b|متوسط/.test(text)
        ? "medium"
        : null;
  const count = /\b(?:three|3)\b|ثلاث/.test(request)
    ? 3
    : /\b(?:two|2|both|gifts|scents|fragrances)\b|عطور|هدايا/.test(request)
      ? 2
      : 1;
  return { limit: Number(match[2]), gift, home, scents, strength, count };
}

export function budgetReply(
  request: NonNullable<ReturnType<typeof budgetRequest>>,
  lang: Language,
  items: readonly Pick<
    ProductSummary,
    | "id"
    | "name"
    | "in_stock"
    | "strength"
    | "category"
    | "price_aed"
    | "story"
    | "occasions"
    | "maker_name"
    | "featured"
  >[],
) {
  const picks = items
    .filter(
      (p) =>
        p.in_stock &&
        p.price_aed < request.limit &&
        (!request.gift || p.occasions.includes("gift")) &&
        (!request.home || p.occasions.includes("home")) &&
        (!request.scents || !["food", "craft", "accessory"].includes(p.category)) &&
        (!request.strength || p.strength === request.strength),
    )
    .sort((a, b) => Number(!!b.featured) - Number(!!a.featured) || a.price_aed - b.price_aed)
    .slice(0, request.count);
  if (!picks.length) return null;
  const ar = lang === "ar";
  const strengths = { soft: "ناعم", medium: "متوسط", strong: "قوي" };
  const context = request.gift
    ? ar
      ? "للهدية"
      : "For your gift"
    : request.home
      ? ar
        ? "للبيت"
        : "For your home"
      : ar
        ? "للعطور"
        : "For your scent search";
  const story =
    picks.length === 1
      ? productStory(picks[0]?.story, request.home ? "home" : request.gift ? "gift" : undefined)
      : null;
  const reply =
    context +
    (ar ? "، " : ", ") +
    picks
      .map((p) => {
        const detail = p.strength ? (ar ? strengths[p.strength] : p.strength) : "";
        const maker = p.maker_name ? (ar ? " من " + p.maker_name : " from " + p.maker_name) : "";
        return ar
          ? `${p.name}${maker}، ${detail} بسعر ${p.price_aed} درهم`
          : `${p.name}${maker} — ${detail ? detail + " at " : ""}${p.price_aed} AED`;
      })
      .join(ar ? "، و" : " and ") +
    (story ? ". " + story : ar ? ". نفتح التفاصيل؟" : ". Want a closer look?");
  return {
    reply,
    show: { name: "show", arguments: { view: "picks", ids: picks.map((p) => p.id) } },
  };
}
