import type { ProductSummary } from "./api.js";
import type { Language } from "./session.js";
type StoryItem = Pick<
  ProductSummary,
  "name" | "story" | "maker_name" | "short_description" | "featured_note" | "category"
>;

/** Keep a complete sentence from the selected product, without inventing a backstory. */
export function productStory(raw: string | undefined, occasion?: "home" | "gift") {
  const text = raw?.trim().replace(/^(?:SAMPLE|عينة)\s*—\s*/iu, "");
  if (!text || /placeholder|قصة تجريبية|تجريبي لد|وصف تجريبي/iu.test(text)) return null;
  const lines = text
    .split(/(?<=[.!?؟。])\s+|\n+/u)
    .map((line) => line.trim())
    .filter(
      (line) =>
        line.length > 0 &&
        line.length <= 210 &&
        !/[?؟]$/u.test(line) &&
        !/\S{50}/u.test(line) &&
        (!/[a-z]/i.test(line) || /[aeiouy]/i.test(line)),
    );
  const theme =
    occasion === "home"
      ? /guest|host|majlis|visitor|ضيوف|مجلس|الضيف/iu
      : occasion === "gift"
        ? /gift|mother|family|celebrat|eid\b|هدية|الأم|الجد|العيد|الأعياد|الأعراس/iu
        : null;
  const line = (theme && lines.find((s) => theme.test(s))) || lines[0];
  return line ? line.replace(/[.!。]+$/u, "") + "." : null;
}

function approvedDetail(item: StoryItem, occasion?: "home" | "gift") {
  const story = productStory(item.story, occasion);
  const clean = (value: string) => value.replace(/^(?:SAMPLE|عينة)\s*—\s*/iu, "").trim();
  const detail = [story, item.featured_note, item.short_description].find(
    (line) =>
      line &&
      !/placeholder|تجريبي لد|وصف تجريبي/iu.test(line) &&
      line
        .trim()
        .split(/\s+/)
        .every((w) => w.length < 50) &&
      (!/[a-z]/i.test(line) || /[aeiouy]/i.test(line)),
  );
  const line = detail && clean(detail);
  if (!line) return null;
  return line.replace(/[.!?؟。]+$/u, "") + ".";
}

export function guidePick(first: StoryItem, language: Language) {
  const detail = approvedDetail(first);
  if (!detail) return null;
  return language === "ar" ? `حكاية ${first.name} — ${detail}` : `${first.name} — ${detail}`;
}

/** Only for explicit touch choices. Use the visitor's selected occasion, never an inferred one. */
export function occasionPick(
  item: StoryItem & Pick<ProductSummary, "in_stock" | "occasions" | "price_aed">,
  language: Language,
  occasion: "home" | "gift",
) {
  if (!item.in_stock || !item.occasions.includes(occasion)) return null;
  const ar = language === "ar";
  const reason =
    occasion === "gift"
      ? ar
        ? "لهدية الوالدة"
        : "For your mother’s gift"
      : ar
        ? "للبيت"
        : "For your home";
  const maker = item.maker_name ? (ar ? " من " : " from ") + item.maker_name : "";
  const title =
    item.name + maker + (ar ? " بـ" : " at ") + item.price_aed + (ar ? " درهم" : " AED");
  const detail = approvedDetail(item, occasion);
  if (!detail) return null;
  return ar
    ? `${reason}، شوفوا ${title} — ${detail} نفتح التفاصيل؟`
    : `${reason}, try ${title} — ${detail} Want a closer look?`;
}

type CatalogItem = Omit<StoryItem, "short_description"> &
  Pick<ProductSummary, "id" | "price_aed" | "in_stock" | "occasions" | "strength" | "featured"> & {
    short_description?: string;
    description?: string;
  };

export function scentPicks<
  T extends Pick<ProductSummary, "in_stock" | "category" | "strength" | "featured">,
>(items: readonly T[]) {
  return items
    .filter((p) => p.in_stock && !["food", "craft", "accessory"].includes(p.category))
    .sort((a, b) => Number(!!b.featured) - Number(!!a.featured));
}

// Only a direct request for one named product story bypasses conversation.
// A relative, a gift or a hobby in a visitor's story is not a shopping request.
export function startTour(raw: string, language: Language, items: readonly CatalogItem[]) {
  const text = raw.trim().toLowerCase();
  const named = scentPicks(items).filter((p) => text.includes(p.name.toLowerCase()));
  const first = named[0];
  if (named.length !== 1 || !first?.story?.trim()) return null;
  const question = text.replace(first.name.toLowerCase(), "@").replace(/[.!?؟ ]+$/u, "");
  if (
    !/^(?:(?:tell me|what.s|what is) the story (?:of|behind) @|what inspired @|(?:وش|شو|ما) (?:قصة|حكاية) @|احكي لي قصة @)$/iu.test(
      question,
    )
  )
    return null;
  const asCard = (item: CatalogItem) => ({
    ...item,
    short_description: item.short_description ?? item.description ?? "",
  });
  const reply = guidePick(asCard(first), language);
  if (!reply) return null;
  return {
    reply,
    show: { name: "show", arguments: { view: "picks", ids: [first.id] } },
  };
}
