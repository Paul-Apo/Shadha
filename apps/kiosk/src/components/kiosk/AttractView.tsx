"use client";

import { Button } from "@shada/ui";
import { translate } from "@/i18n";
import { useT } from "@/i18n/use-t";
import { CamelStage } from "./CamelStage";
import { Showcase } from "./Highlights";
import { TopLine } from "./KioskHeader";
import { useKiosk } from "./KioskProvider";
import { LanguageToggle } from "./LanguageToggle";

/**
 * The idle screen. Any tap starts a visit (except on the language toggle, which only
 * picks the language the visit will start in). The call to action is always bilingual.
 */
export function AttractView() {
  const { visit } = useKiosk();
  const t = useT();
  const start = () => void visit.start();

  return (
    <div className="relative flex size-full flex-col" onClick={start}>
      <TopLine
        aside={
          <div onClick={(e) => e.stopPropagation()}>
            <LanguageToggle />
          </div>
        }
      />
      <div className="grid min-h-0 flex-1 grid-cols-[9fr_8fr_4fr] gap-16 ps-12 pe-16 pb-12">
        <CamelStage size="full" />
        <div className="flex flex-col justify-center gap-8">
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
        </div>
        <Showcase className="justify-center" />
      </div>
    </div>
  );
}
