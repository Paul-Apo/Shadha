import type { ProductCategory, ProductSummary, Strength } from "@shada/shared";

export const BUDGETS = ["under100", "100to250", "over250"] as const;
export type Budget = (typeof BUDGETS)[number];

export interface CatalogFilters {
  category?: ProductCategory;
  strength?: Strength;
  budget?: Budget;
  /** Set by a suggestion chip; matches the catalog's `occasions` values. */
  occasion?: string;
}

export const NO_FILTERS: CatalogFilters = {};

/** Under 100 AED; 100 to 250 AED inclusive; over 250 AED. */
export function inBudget(price: number, budget: Budget): boolean {
  if (budget === "under100") return price < 100;
  if (budget === "100to250") return price >= 100 && price <= 250;
  return price > 250;
}

export function filterProducts(
  items: readonly ProductSummary[],
  filters: CatalogFilters,
): ProductSummary[] {
  return items.filter(
    (p) =>
      (!filters.category || p.category === filters.category) &&
      (!filters.strength || p.strength === filters.strength) &&
      (!filters.budget || inBudget(p.price_aed, filters.budget)) &&
      (!filters.occasion || p.occasions.includes(filters.occasion)),
  );
}

export function hasFilters(filters: CatalogFilters): boolean {
  return Object.values(filters).some((v) => v !== undefined);
}

/** Categories that actually appear in the catalog, in a stable order. */
export function categoriesIn(items: readonly ProductSummary[]): ProductCategory[] {
  return [...new Set(items.map((p) => p.category))].sort();
}

/**
 * The suggested-question chips. Until the camel can answer, each one is just a
 * catalog filter: it shows products, it never says anything about them.
 */
export const SUGGESTIONS = {
  gift: { occasion: "gift" },
  home: { occasion: "home" },
  bakhoor: { category: "bakhoor" },
  everything: {},
} as const satisfies Record<string, CatalogFilters>;
export type SuggestionId = keyof typeof SUGGESTIONS;
export const SUGGESTION_IDS = Object.keys(SUGGESTIONS) as SuggestionId[];

export const MAX_RECOMMENDATIONS = 4;

/** Up to four in-stock matches, in catalog order. */
export function recommend(items: readonly ProductSummary[], id: SuggestionId): ProductSummary[] {
  return filterProducts(items, SUGGESTIONS[id])
    .filter((p) => p.in_stock)
    .slice(0, MAX_RECOMMENDATIONS);
}

/**
 * What a recommendation's reason line is made of: catalog fields only, so the
 * line can never say anything the maker didn't approve.
 */
export interface ReasonParts {
  strength: Strength | null;
  occasion: string | null;
  priceAed: number;
}

export function reasonParts(product: ProductSummary, preferOccasion?: string): ReasonParts {
  const occasion =
    preferOccasion && product.occasions.includes(preferOccasion)
      ? preferOccasion
      : (product.occasions[0] ?? null);
  return { strength: product.strength, occasion, priceAed: product.price_aed };
}
