"use client";

import type { ProductSummary } from "@shada/shared";
import { formatAed } from "@/components/ui";
import { isMessageKey } from "@/i18n";
import { useT } from "@/i18n/use-t";
import { reasonParts } from "@/lib/catalog-filters";
import { useKioskStore } from "./KioskProvider";

/**
 * "Soft · For home · AED 120": a recommendation's reason, built only from catalog
 * fields so it can't claim anything the maker didn't approve.
 */
export function ReasonLine({ product, occasion }: { product: ProductSummary; occasion?: string }) {
  const t = useT();
  const language = useKioskStore((s) => s.language);
  const parts = reasonParts(product, occasion);
  const occasionKey = parts.occasion ? `occasion.${parts.occasion}` : null;
  const items = [
    parts.strength ? t(`strength.${parts.strength}`) : null,
    // Occasions are free text in the catalog: translate the ones we know, show others as written.
    occasionKey ? (isMessageKey(occasionKey) ? t(occasionKey) : parts.occasion) : null,
    t("price.aed", { amount: formatAed(parts.priceAed, language) }),
  ].filter((x): x is string => Boolean(x));
  return <p className="text-body text-faded-ink tabular-nums">{items.join(" · ")}</p>;
}
