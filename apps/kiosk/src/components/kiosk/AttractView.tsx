"use client";

import { useVisitMusic } from "./VisitMusic";

import { RecapQr } from "./RecapQr";
import { useState, useEffect, useSyncExternalStore } from "react";
import { Button } from "@shada/ui";
import { translate } from "@/i18n";
import { useT } from "@/i18n/use-t";
import { CamelStage } from "./CamelStage";
import { Showcase } from "./Highlights";
import { TopLine } from "./KioskHeader";
import { useKiosk, useKioskStore } from "./KioskProvider";
import { CounterReturn } from "./Keepsake";
import { LanguageToggle } from "./LanguageToggle";

const subscribe = () => () => {};

/**
 * The visitor can pick a language, start a visit or retrieve their keepsake without a new order.
 */
export function AttractView() {
  const language = useKioskStore((s) => s.language);
  const origin = useSyncExternalStore(
    subscribe,
    () => window.location.origin,
    () => "",
  );
  const { visit } = useKiosk();
  const [returning, setReturning] = useState(false);
  useEffect(() => {
    if (!returning) return;
    const timer = setTimeout(() => setReturning(false), 45000);
    return () => clearTimeout(timer);
  }, [returning]);
  const t = useT();
  const music = useVisitMusic();
  const start = () => {
    music?.start();
    void visit.start();
  };

  return (
    <div className="relative flex size-full flex-col" onClick={returning ? undefined : start}>
      <TopLine
        aside={
          <div onClick={(e) => e.stopPropagation()}>
            <LanguageToggle />
          </div>
        }
      />
      <div className="grid min-h-0 flex-1 grid-cols-[9fr_8fr_4fr] gap-16 ps-12 pe-16 pb-6">
        <CamelStage size="full" />
        <div className="flex flex-col justify-center gap-8">
          {returning ? (
            <CounterReturn cancel={() => setReturning(false)} />
          ) : (
            <>
              <h1 className="type-display text-ink animate-rise">{t("attract.title")}</h1>
              <Button
                className="min-h-14 self-start px-10 whitespace-nowrap"
                onClick={(e) => {
                  e.stopPropagation();
                  start();
                }}
              >
                <span lang="en">{translate("en", "attract.tap")}</span>
                <span aria-hidden="true" className="px-2 text-on-bronze/60">
                  ·
                </span>
                <span lang="ar">{translate("ar", "attract.tap")}</span>
              </Button>
              <div className="flex items-center gap-5">
                {origin && (
                  <RecapQr
                    url={origin + "/catalog?lang=" + language}
                    size={160}
                    caption={
                      language === "ar" ? "امسح لتصفح المنتجات" : "Scan to explore the products"
                    }
                  />
                )}
                <button
                  type="button"
                  className="min-h-12 type-caption text-bronze-ink underline underline-offset-4"
                  onClick={(e) => {
                    e.stopPropagation();
                    setReturning(true);
                  }}
                >
                  {t("counter.back")}
                </button>
              </div>
            </>
          )}
        </div>
        <Showcase className="justify-center" />
      </div>
    </div>
  );
}
