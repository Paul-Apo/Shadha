"use client";

import { MusicButton } from "./VisitMusic";

import { Button, Chip } from "@shada/ui";
import type { ReactNode } from "react";
import { useT } from "@/i18n/use-t";
import { basketCount } from "@/lib/store";
import { useKiosk, useKioskStore } from "./KioskProvider";
import { LanguageToggle } from "./LanguageToggle";

function BasketButton() {
  const { store } = useKiosk();
  const count = useKioskStore((s) => basketCount(s.basket));
  const t = useT();
  return (
    <Chip
      selected={count > 0}
      aria-pressed={undefined}
      className="lining-nums"
      onClick={() => store.getState().setBasketOpen(true)}
    >
      {t("basket.button", { count })}
    </Chip>
  );
}

/** The quiet line across the top of every screen: Shada and the souq on the start side. */
export function TopLine({ aside }: { aside?: ReactNode }) {
  const t = useT();
  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-6 px-16">
      <p data-brand className="flex items-baseline gap-4">
        <span className="type-h3 text-ink">
          <span lang="en">Shada</span>
          <span aria-hidden="true" className="px-1.5 text-gold">
            ·
          </span>
          <span lang="ar">شذى</span>
        </span>
        <span className="type-label text-bronze-ink">{t("masthead.title")}</span>
      </p>
      {aside ? <div className="flex items-center gap-3">{aside}</div> : null}
    </header>
  );
}

/** The top line with the visit's controls: language, basket, start over. */
export function KioskHeader() {
  const { visit } = useKiosk();
  const t = useT();
  return (
    <TopLine
      aside={
        <>
          <MusicButton />
          <LanguageToggle />
          <BasketButton />
          <Button variant="ghost" onClick={() => visit.end()}>
            {t("visit.startOver")}
          </Button>
        </>
      }
    />
  );
}
