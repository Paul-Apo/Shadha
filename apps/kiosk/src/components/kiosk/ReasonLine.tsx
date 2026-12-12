import type { ProductSummary } from "@shada/shared";
import { isMessageKey, type MessageKey, type TranslateVars } from "@/i18n";
import { reasonParts } from "@/lib/catalog-filters";
import type { Locale } from "@/lib/locale";
import { formatAed } from "@/lib/price";

/**
 * "Soft · For a gift · AED 120": a recommendation's reason, built only from catalog
 * fields so it can't claim anything the maker didn't approve.
 */
export function reasonLine(
  t: (key: MessageKey, vars?: TranslateVars) => string,
  language: Locale,
  product: ProductSummary,
  occasion?: string,
): string {
  const parts = reasonParts(product, occasion);
  const occasionKey = parts.occasion ? `occasion.${parts.occasion}` : null;
  return [
    parts.strength ? t(`strength.${parts.strength}`) : null,
    // Occasions are free text in the catalog: translate the ones we know, show others as written.
    occasionKey ? (isMessageKey(occasionKey) ? t(occasionKey) : parts.occasion) : null,
    t("price.aed", { amount: formatAed(parts.priceAed, language) }),
  ]
    .filter((x): x is string => Boolean(x))
    .join(" · ");
}
