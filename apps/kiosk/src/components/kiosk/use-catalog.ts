"use client";

import type { ProductSummary } from "@shada/shared";
import { useEffect, useMemo, useState } from "react";
import { useKiosk, useKioskStore } from "./KioskProvider";

export type CatalogLoad =
  | { status: "loading" }
  | { status: "error"; retry: () => void }
  | { status: "ready"; items: ProductSummary[] };

/**
 * The approved catalog in the current language. Loaded once per language and kept in
 * the store, so the grid, recommendations and basket all read the same list.
 */
export function useCatalog(): CatalogLoad {
  const { api, store } = useKiosk();
  const language = useKioskStore((s) => s.language);
  const items = useKioskStore((s) => s.catalog[language]);
  const [failure, setFailure] = useState<{ language: string; attempt: number } | null>(null);
  const [attempt, setAttempt] = useState(0);

  // Load the other language once too, so cards can show product names in both scripts.
  const otherLanguage = language === "ar" ? "en" : "ar";
  const otherItems = useKioskStore((s) => s.catalog[otherLanguage]);
  useEffect(() => {
    if (otherItems) return;
    let cancelled = false;
    void api.searchProducts({ lang: otherLanguage }).then((r) => {
      if (!cancelled && r.ok) store.getState().setCatalog(otherLanguage, r.data);
    });
    return () => {
      cancelled = true;
    };
  }, [api, store, otherLanguage, otherItems]);

  useEffect(() => {
    if (items) return;
    let cancelled = false;
    void api.searchProducts({ lang: language }).then((r) => {
      if (cancelled) return;
      if (r.ok) store.getState().setCatalog(language, r.data);
      else setFailure({ language, attempt });
    });
    return () => {
      cancelled = true;
    };
  }, [api, store, language, items, attempt]);

  if (items) return { status: "ready", items };
  if (failure?.language === language && failure.attempt === attempt) {
    return { status: "error", retry: () => setAttempt((a) => a + 1) };
  }
  return { status: "loading" };
}

/** Looks a product up in whatever catalog is loaded (for names and display prices). */
export function useCatalogLookup(): Map<string, ProductSummary> {
  const language = useKioskStore((s) => s.language);
  const items = useKioskStore((s) => s.catalog[language]);
  return useMemo(() => new Map(items?.map((p) => [p.id, p])), [items]);
}
