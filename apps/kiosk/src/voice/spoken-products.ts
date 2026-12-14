import type { ProductSummary } from "@shada/shared";
import type { KioskStore } from "@/lib/store";
import { translate } from "@/i18n";

function words(raw: string) {
  return raw
    .toLowerCase()
    .normalize("NFKC")
    .replace(/[\u064b-\u065f\u0640]/gu, "")
    .replace(/[٠-٩]/gu, (n) => String(n.charCodeAt(0) - 1632))
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\b(?:b[au]k+h?[ou]+r|bakhour|bukhoor)\b/g, "bakhoor")
    .replace(/\b(?:dukhun|dukhoun|dukhoor)\b/g, "dukhoon")
    .replace(/(?:^| )ال(بخور|دخون|عود|مخمرية)(?= |$)/gu, " $1")
    .replace(
      /\b(bakhoor|perfume oil) (one|two)\b/g,
      (_, name, n) => name + (n === "one" ? " 1" : " 2"),
    )
    .trim();
}

// Exact product names take priority over a category or a note in the description.
export function mentionedProducts(
  line: string,
  items: readonly ProductSummary[],
  preferred: readonly string[] = [],
) {
  const text = " " + words(line) + " ";
  const position = (name: string) => text.indexOf(" " + words(name) + " ");
  const named = items
    .map((item) => ({ item, at: position(item.name) }))
    .filter((match) => match.at >= 0)
    .sort((a, b) => a.at - b.at || b.item.name.length - a.item.name.length);
  if (
    named.length &&
    preferred.length > 1 &&
    named.every(({ item }) => preferred.includes(item.id))
  )
    return [...preferred];
  if (named.length)
    return named
      .filter(
        ({ item, at }, i) => item.in_stock && !named.slice(0, i).some((other) => other.at === at),
      )
      .map(({ item }) => item.id)
      .slice(0, 3);
  const matches = items.filter(
    (item) =>
      item.in_stock &&
      (["en", "ar"] as const).some(
        (lang) => position(translate(lang, `category.${item.category}`)) >= 0,
      ),
  );
  const byMaker = matches.filter((item) => item.maker_name && position(item.maker_name) >= 0);
  const chosen = matches.filter((item) => preferred.includes(item.id));
  return (byMaker.length ? byMaker : chosen.length ? chosen : matches).map((p) => p.id).slice(0, 3);
}

export function showSpokenProducts(
  store: KioskStore,
  line: string,
  preferred: readonly string[] = [],
) {
  const s = store.getState();
  if (s.view.name !== "conversation" || s.basketOpen) return;
  const picks = mentionedProducts(line, s.catalog[s.language] ?? [], preferred);
  if (
    !picks.length ||
    (picks.length === s.picks.length &&
      picks.every((id, i) => id === s.picks[i]) &&
      !s.view.suggestion)
  )
    return;
  store.setState({ picks, hostStopped: true, view: { name: "conversation" } });
}
