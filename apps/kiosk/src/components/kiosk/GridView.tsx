"use client";

import type { ProductSummary } from "@shada/shared";
import type { ReactNode } from "react";
import { Button, Chip, Eyebrow, Skeleton } from "@shada/ui";
import { isMessageKey } from "@/i18n";
import { useT } from "@/i18n/use-t";
import {
  BUDGETS,
  categoriesIn,
  filterProducts,
  hasFilters,
  type CatalogFilters,
} from "@/lib/catalog-filters";
import { STRENGTHS } from "@shada/shared";
import { AskTheMaker } from "./AskTheMaker";
import { useKiosk, useKioskStore } from "./KioskProvider";
import { ProductTile } from "./ProductTile";
import { useCatalog } from "./use-catalog";
import { VisitLayout } from "./VisitLayout";

/** Toggles one filter: tapping the selected chip clears it. */
function toggle<K extends keyof CatalogFilters>(
  filters: CatalogFilters,
  key: K,
  value: CatalogFilters[K],
): CatalogFilters {
  const next = { ...filters };
  if (next[key] === value) delete next[key];
  else next[key] = value;
  return next;
}

function FilterRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className="flex items-center gap-4">
      <span className="w-22 shrink-0 type-label text-ink-muted">{label}</span>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

function FilterBar({ items }: { items: ProductSummary[] }) {
  const { store } = useKiosk();
  const filters = useKioskStore((s) => s.filters);
  const t = useT();
  const set = (next: CatalogFilters) => store.getState().setFilters(next);
  const occasionKey = filters.occasion ? `occasion.${filters.occasion}` : null;

  return (
    <div className="flex flex-col gap-2 hairline-b border-line pb-4">
      <FilterRow label={t("filter.category")}>
        {categoriesIn(items).map((c) => (
          <Chip
            size="compact"
            key={c}
            selected={filters.category === c}
            onClick={() => set(toggle(filters, "category", c))}
          >
            {t(`category.${c}`)}
          </Chip>
        ))}
      </FilterRow>
      <FilterRow label={t("filter.strength")}>
        {STRENGTHS.map((s) => (
          <Chip
            size="compact"
            key={s}
            selected={filters.strength === s}
            onClick={() => set(toggle(filters, "strength", s))}
          >
            {t(`strength.${s}`)}
          </Chip>
        ))}
      </FilterRow>
      <FilterRow label={t("filter.budget")}>
        {BUDGETS.map((b) => (
          <Chip
            size="compact"
            key={b}
            selected={filters.budget === b}
            onClick={() => set(toggle(filters, "budget", b))}
          >
            {t(`budget.${b}`)}
          </Chip>
        ))}
        {/* A suggestion's occasion shows as a chip that removes it. */}
        {filters.occasion && occasionKey ? (
          <Chip
            size="compact"
            selected
            onClick={() => set(toggle(filters, "occasion", filters.occasion))}
          >
            {isMessageKey(occasionKey) ? t(occasionKey) : filters.occasion}
            <span aria-hidden="true" className="text-ink-muted">
              ✕
            </span>
          </Chip>
        ) : null}
      </FilterRow>
    </div>
  );
}

/** The whole approved catalog as an editorial grid of cards, with filter chips above it. */
export function GridView() {
  const { store } = useKiosk();
  const filters = useKioskStore((s) => s.filters);
  const catalog = useCatalog();
  const t = useT();

  return (
    <VisitLayout stage="narrow">
      <div className="flex flex-col gap-6">
        <div className="flex items-end justify-between gap-6">
          <div className="flex flex-col gap-1">
            <Eyebrow>{t("masthead.title")}</Eyebrow>
            <h2 className="type-h1 text-ink">{t("grid.title")}</h2>
          </div>
          <Button
            variant="ghost"
            onClick={() => store.getState().setView({ name: "conversation" })}
          >
            {t("grid.backToGuide")}
          </Button>
        </div>

        {catalog.status === "error" ? (
          <AskTheMaker onRetry={catalog.retry} />
        ) : catalog.status === "loading" ? (
          <>
            <p className="sr-only">{t("grid.loading")}</p>
            <div className="grid grid-cols-3 gap-8">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} shape="card" />
              ))}
            </div>
          </>
        ) : (
          <>
            <FilterBar items={catalog.items} />
            <Results
              items={filterProducts(catalog.items, filters)}
              filtered={hasFilters(filters)}
            />
          </>
        )}
      </div>
    </VisitLayout>
  );
}

function Results({ items, filtered }: { items: ProductSummary[]; filtered: boolean }) {
  const { store } = useKiosk();
  const t = useT();
  if (items.length === 0) {
    return (
      <div className="flex flex-col items-start gap-6 py-10">
        <p className="type-h3 text-ink-muted">{t("grid.empty")}</p>
        {filtered ? (
          <Button variant="secondary" onClick={() => store.getState().setFilters({})}>
            {t("grid.clear")}
          </Button>
        ) : null}
      </div>
    );
  }
  return (
    <ul className="grid grid-cols-3 gap-x-8 gap-y-10 pb-6">
      {items.map((p) => (
        <li key={p.id}>
          <ProductTile product={p} from={{ name: "grid" }} ratio="landscape" />
        </li>
      ))}
    </ul>
  );
}
