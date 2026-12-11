"use client";

import { Masthead, SaduBorder } from "@/components/ui";
import { translate } from "@/i18n";
import { useT } from "@/i18n/use-t";
import { useKiosk } from "./KioskProvider";

/** The idle screen. The whole screen is one button; the call to action is always bilingual. */
export function AttractView() {
  const { visit } = useKiosk();
  const t = useT();
  return (
    <button
      type="button"
      onClick={() => void visit.start()}
      className="flex size-full flex-col items-center text-ink focus-visible:outline-none"
    >
      <Masthead />
      <div className="flex flex-1 flex-col items-center justify-center gap-10">
        {/* The camel arrives here; for now, its dune. */}
        <svg aria-hidden="true" viewBox="0 0 800 200" className="w-[800px]">
          <path d="M0 200 C 200 60, 420 40, 800 170 L 800 200 Z" fill="var(--dune-sand)" />
        </svg>
        <p className="flex items-baseline gap-8 text-h1 font-bold text-sadu-red">
          <span lang="en" className="font-headline">
            {translate("en", "attract.tap")}
          </span>
          <span aria-hidden="true">/</span>
          <span lang="ar">{translate("ar", "attract.tap")}</span>
        </p>
        <p className="text-lead text-faded-ink">{t("attract.hint")}</p>
      </div>
      <SaduBorder />
    </button>
  );
}
