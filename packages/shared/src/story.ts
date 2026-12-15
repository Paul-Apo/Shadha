import type { ProductSummary } from "./api.js";
import type { Language } from "./session.js";
type StoryItem = Pick<
  ProductSummary,
  | "name"
  | "story"
  | "description"
  | "short_description"
  | "maker_name"
  | "featured_note"
  | "category"
>;

const historical =
  /centur|years? ago|year \d|ancient|long before|grew out of|in the Gulf|نشأت|توارث|tradition|history|generations?|grandmother|caravan|passed down|originally|once used|\b(?:was|were) used|\b\d{3,4}\b|قرون|القرن|قديما|القدم|منذ|كانت|قوافل|الجدّ?ات|التراث|أجيال|سنة|عام /iu;
const practice =
  /guest|host|majlis|visitor|family|families|women|celebrat|wedding|prayer|eid\b|respect|ritual|craft|ضيوف|مجلس|الضيف|العيد|الأعياد|الأعراس|في الخليج|النساء|الجدّ?ات|احترام|البيت/iu;
function sentences(raw?: string) {
  const text = raw?.trim().replace(/^(?:SAMPLE|عينة)\s*—\s*/iu, "");
  if (!text || /placeholder|قصة تجريبية|تجريبي لد|وصف تجريبي/iu.test(text)) return [];
  return text
    .split(/(?<=[.!?؟。])\s+|\n+/u)
    .map((s) => s.trim())
    .filter(
      (s) =>
        s.length > 0 &&
        s.length <= 245 &&
        !/\S{50}|[?؟]$|\bAED\b|درهم|ingredients?:|blend of|blend that|made from|خلطة عطرية|المكونات|…$/iu.test(
          s,
        ),
    );
}

// Extract whole approved sentences, keeping dates, attribution and uncertainty intact.
export function productStory(raw?: string, description?: string) {
  const story = sentences(raw);
  const background = sentences(description).filter((s) => historical.test(s) || practice.test(s));
  const lines = [...story, ...background];
  const origin =
    lines.find((s) => /\byear \d|نحو عام /iu.test(s)) ?? lines.find((s) => historical.test(s));
  const custom = lines
    .slice(origin ? lines.indexOf(origin) + 1 : 0)
    .find((s) => s !== origin && practice.test(s));
  const first = origin ?? custom ?? story[0];
  if (!first) return null;
  const second = origin && custom && first.length + custom.length < 370 ? custom : null;
  return [first, second]
    .filter(Boolean)
    .map((s) => s?.replace(/[.!。]+$/u, "") + ".")
    .join(" ");
}

export function guidePick(item: StoryItem, language: Language) {
  const detail = productStory(item.story, item.description ?? item.short_description);
  if (!detail) return null;
  return language === "ar" ? `حكاية ${item.name} — ${detail}` : `${item.name} — ${detail}`;
}

export function occasionPick(
  item: StoryItem & Pick<ProductSummary, "in_stock" | "occasions" | "price_aed">,
  language: Language,
  occasion: "home" | "gift",
) {
  if (!item.in_stock || !item.occasions.includes(occasion)) return null;
  return guidePick(item, language);
}

type CatalogItem = Omit<StoryItem, "short_description"> &
  Pick<ProductSummary, "id" | "price_aed" | "in_stock" | "occasions" | "strength" | "featured"> & {
    short_description?: string;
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
  const named = items.filter((p) => p.in_stock && text.includes(p.name.toLowerCase()));
  const first = named[0];
  if (named.length !== 1 || !first) return null;
  const question = text.replace(first.name.toLowerCase(), "@").replace(/[.!?؟ ]+$/u, "");
  if (
    !/^(?:(?:tell me|what.s|what is) the (?:story|history) (?:of|behind) @|what inspired @|(?:وش|شو|ما) (?:قصة|حكاية|تاريخ) @|احكي لي قصة @)$/iu.test(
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
    show: { name: "show", arguments: { view: "picks", ids: [first.id], narrate: true } },
  };
}
