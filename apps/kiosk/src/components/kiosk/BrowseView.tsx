"use client";

import type { CatalogIndexItem } from "@shada/shared";
import { useEffect, useState } from "react";
import { Button, Clipping, Masthead, Price } from "@/components/ui";
import { useT } from "@/i18n/use-t";
import { basketCount } from "@/lib/store";
import { AskTheMaker } from "./AskTheMaker";
import { useKiosk, useKioskStore } from "./KioskProvider";
import { LanguageToggle } from "./LanguageToggle";

type Load =
  { status: "loading" } | { status: "error" } | { status: "ready"; items: CatalogIndexItem[] };

/** Loads the approved catalog in the current language; reloads when the language changes. */
function useCatalog(): { load: Load; retry: () => void } {
  const { api } = useKiosk();
  const language = useKioskStore((s) => s.language);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ key: string; load: Load } | null>(null);
  const key = `${language}:${attempt}`;

  useEffect(() => {
    let cancelled = false;
    void api.catalogIndex(language).then((r) => {
      if (cancelled) return;
      setResult({ key, load: r.ok ? { status: "ready", items: r.data } : { status: "error" } });
    });
    return () => {
      cancelled = true;
    };
  }, [api, language, key]);

  return {
    load: result?.key === key ? result.load : { status: "loading" },
    retry: () => setAttempt((a) => a + 1),
  };
}

export function BrowseView() {
  const { visit, store } = useKiosk();
  const count = useKioskStore((s) => basketCount(s.basket));
  const { load, retry } = useCatalog();
  const t = useT();

  return (
    <div className="flex size-full flex-col">
      <Masthead
        size="compact"
        aside={
          <>
            <LanguageToggle />
            <span
              className="rounded-full border-2 border-ink px-6 py-3 tabular-nums"
              aria-live="polite"
            >
              {t("basket.count", { count })}
            </span>
            <Button variant="quiet" onClick={() => visit.end()}>
              {t("visit.startOver")}
            </Button>
          </>
        }
      />
      <main className="flex-1 overflow-y-auto px-12 py-10">
        <h2 className="mb-8 text-h2 font-bold">{t("browse.title")}</h2>
        {load.status === "loading" ? (
          <p className="text-lead text-faded-ink">{t("browse.loading")}</p>
        ) : load.status === "error" ? (
          <AskTheMaker onRetry={retry} />
        ) : load.items.length === 0 ? (
          <p className="text-lead text-faded-ink">{t("browse.empty")}</p>
        ) : (
          <ul className="grid grid-cols-3 gap-10">
            {load.items.map((item, i) => (
              <li key={item.id}>
                <Clipping
                  tilt={i % 2 === 0 ? "left" : "right"}
                  className="flex h-full flex-col gap-4"
                >
                  <h3 className="text-h3 font-bold">{item.name}</h3>
                  <Price amount={item.price_aed} className="text-lead" />
                  <Button
                    className="mt-auto self-start"
                    onClick={() => store.getState().addToBasket(item.id)}
                  >
                    {t("basket.add")}
                  </Button>
                </Clipping>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
