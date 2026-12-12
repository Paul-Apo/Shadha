"use client";

import { Showcase } from "./Highlights";
import { Masthead, SaduBorder } from "@/components/ui";
import { translate } from "@/i18n";
import { useT } from "@/i18n/use-t";
import { CamelStage } from "./CamelStage";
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
    <div className="flex size-full flex-col" onClick={start}>
      <Masthead />
      <div className="flex min-h-0 flex-1">
        <CamelStage size="wide" />
        <div className="relative flex flex-1 flex-col items-center justify-center gap-8 px-12">
          <div className="absolute end-12 top-8" onClick={(e) => e.stopPropagation()}>
            <LanguageToggle />
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              start();
            }}
            className="flex animate-pulse-ring flex-col items-center gap-4 rounded-full bg-sadu-red px-20 py-12 text-aged-paper transition active:scale-95"
          >
            <span lang="en" className="font-headline text-h1 leading-none font-bold">
              {translate("en", "attract.tap")}
            </span>
            <span lang="ar" className="text-h1 leading-none font-bold">
              {translate("ar", "attract.tap")}
            </span>
          </button>
          <Showcase />
          <p className="text-lead text-faded-ink">{t("attract.hint")}</p>
        </div>
      </div>
      <SaduBorder />
    </div>
  );
}
