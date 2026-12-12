import type { ProductSummary } from "./api.js";
import type { Language } from "./session.js";
type StoryItem = Pick<
  ProductSummary,
  "name" | "story" | "maker_name" | "short_description" | "featured_note" | "category"
>;

export function storyLine(item: StoryItem, language: Language) {
  const ar = language === "ar";
  const raw = item.story?.trim();
  const story =
    raw?.match(/^[^.!?؟。\n]{1,210}[.!?؟。](?:\s|$)/u)?.[0]?.trim() ??
    (raw && raw.length <= 150 && !/[.!?؟。\n]/.test(raw) ? raw : null);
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
  return (
    (ar ? `خلّنا نبدأ بـ${item.name}، ` : `Try ${item.name} — `) +
    line.replace(/[.!?؟。]+$/u, "") +
    "."
  );
}

export function guidePick(first: StoryItem, language: Language, second?: StoryItem) {
  const ar = language === "ar";
  const story = storyLine(first, language);
  if (!story) return null;
  if (second) {
    const notes = second.short_description
      .replace(/^(?:SAMPLE|عينة)\s*—\s*/iu, "")
      .replace(/[.!?]+$/, "");
    const detail =
      notes && !/[.!?؟]/.test(notes) && notes.length < 80 && !/placeholder|تجريبي/.test(notes)
        ? ar
          ? "، " + notes
          : " with " + notes[0]?.toLowerCase() + notes.slice(1)
        : "";
    return (
      story +
      (ar
        ? ` نبدأ بهالعطر ولا نجرب ${second.name}${detail}؟`
        : ` Would you start with that one or try ${second.name}${detail}?`)
    );
  }
  const maker = first.maker_name;
  if (!maker || ["food", "craft", "accessory"].includes(first.category)) return story;
  return (
    story +
    (ar
      ? ` ودّك تسأل ${maker} عند الكاونتر إذا تقدر تشمّه؟`
      : ` Want to ask ${maker} at the counter for a sniff?`)
  );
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

// Handle broad discovery and named stories. Leave prices, specific preferences,
// sensitive topics and action requests to the normal conversational tool loop.
export function startTour(raw: string, language: Language, items: readonly CatalogItem[]) {
  const text = raw.trim().toLowerCase();
  if (
    /\d|[٠-٩]|\b(?:no|not looking|just browsing|just looking|price|cost|basket|buy|add|allerg\w*|ingredients|recipe|safe|health|cure|medical|maker|ignore|invent|pretend|except|without|only|compare|how to)\b|سعر|كم |بس أتفرج|فقط|سلة|صانع|علاج|وصفة|حساسية|مكونات|بدون/iu.test(
      items.reduce((remaining, item) => remaining.replace(item.name.toLowerCase(), ""), text),
    )
  )
    return null;
  const story = /\b(?:story|inspired|stories)\b|حكاية|حكايات|قصة|قصه|سالفة|سالفه/iu.test(text);
  const gift =
    /\bgift\b|\bfor my (?:mother|mom|mum|sister|father|wife|husband|friend)\b|هدية|هديه|لأمي|لامي|للوالدة/u.test(
      text,
    );
  const broad =
    /^(?:where (?:do|should) i start|what (?:do you (?:have|sell|recommend)|would you recommend)|show me (?:your )?(?:highlights|favourites|perfumes)|شو عندكم|شو تنصحني)[?؟!. ]*$/iu.test(
      text,
    );
  if (!story && !gift && !broad) return null;
  if (
    !story &&
    /\b(?:don.t want|not (?:a|interested)|avoid|already|bought|want to pay)\b|ما أبي|ما أبغي|ما ابي|لا أريد/iu.test(
      text,
    )
  )
    return null;
  const available = scentPicks(items);
  const named = available.filter((p) => text.includes(p.name.toLowerCase()));
  if (named.length > 1 || (!story && named.length)) return null;
  if (
    story &&
    !named.length &&
    !/^(?:tell me (?:a|the) story|what.s the story|احكي لي قصة|قول لي القصة)[?؟!. ]*$/iu.test(text)
  )
    return null;
  if (
    !story &&
    /\b(?:under|budget|rose|oud|musk|soft|light|strong|floral|spicy|bakhoor|attar|oil|cheaper|size|home)\b|ناعم|خفيف|قوي|بخور|ورد|عود|مسك|أقل|درهم/iu.test(
      text,
    )
  )
    return null;
  const options = available.filter((p) => !gift || p.occasions.includes("gift"));
  const picks = named.length ? named : options.slice(0, 2);
  const first = picks[0];
  if (!first || (!first.story?.trim() && story)) return null;
  const asCard = (item: CatalogItem) => ({
    ...item,
    short_description: item.short_description ?? item.description ?? "",
  });
  const reply = guidePick(asCard(first), language, picks[1] ? asCard(picks[1]) : undefined);
  if (!reply) return null;
  return {
    reply,
    show: { name: "show", arguments: { view: "picks", ids: picks.map((p) => p.id) } },
  };
}
