"use client";

import type { ProductSummary } from "@shada/shared";
import type { ReactNode } from "react";
import { Button, Chip, SkeletonClipping } from "@/components/ui";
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
import { ProductClipping } from "./ProductClipping";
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
    <div className="flex items-center gap-4">
      <span className="w-48 shrink-0 text-body font-bold text-faded-ink">{label}</span>
      <div className="flex flex-wrap gap-3">{children}</div>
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
    <div className="flex flex-col gap-4">
      <FilterRow label={t("filter.category")}>
        {categoriesIn(items).map((c) => (
          <Chip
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
            key={b}
            selected={filters.budget === b}
            onClick={() => set(toggle(filters, "budget", b))}
          >
            {t(`budget.${b}`)}
          </Chip>
        ))}
        {/* A suggestion's occasion shows as a chip that removes it. */}
        {filters.occasion && occasionKey ? (
          <Chip selected onClick={() => set(toggle(filters, "occasion", filters.occasion))}>
            {isMessageKey(occasionKey) ? t(occasionKey) : filters.occasion} ✕
          </Chip>
        ) : null}
      </FilterRow>
    </div>
  );
}

/** The whole approved catalog as newspaper columns of clippings, with filter chips. */
export function GridView() {
  const { store } = useKiosk();
  const filters = useKioskStore((s) => s.filters);
  const catalog = useCatalog();
  const t = useT();

  return (
    <VisitLayout stage="narrow">
      <div className="flex flex-col gap-8">
        <div className="flex items-center justify-between gap-6">
          <h2 className="text-h2 font-bold">{t("grid.title")}</h2>
          <Button
            variant="quiet"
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
            <div className="columns-3 gap-10">
              {[0, 1, 2].map((i) => (
                <SkeletonClipping key={i} className="mb-10 break-inside-avoid" />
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
        <p className="text-h3">{t("grid.empty")}</p>
        {filtered ? (
          <Button variant="secondary" onClick={() => store.getState().setFilters({})}>
            {t("grid.clear")}
          </Button>
        ) : null}
      </div>
    );
  }
  return (
    // Newspaper columns, divided by a double column rule.
    <ul className="columns-3 gap-10 [column-rule:5px_double_var(--ink)]">
      {items.map((p, i) => (
        <li key={p.id} className="mb-10 break-inside-avoid">
          <ProductClipping
            product={p}
            from={{ name: "grid" }}
            tilt={i % 3 === 1 ? "right" : i % 3 === 2 ? "left" : "none"}
          />
        </li>
      ))}
    </ul>
  );
}
