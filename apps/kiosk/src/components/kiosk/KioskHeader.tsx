"use client";

import { Button, Chip, Masthead } from "@/components/ui";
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
      toggle={false}
      selected={count > 0}
      className="tabular-nums"
      onClick={() => store.getState().setBasketOpen(true)}
    >
      {t("basket.button", { count })}
    </Chip>
  );
}

/** The compact masthead with the visit's controls: language, basket, start over. */
export function KioskHeader() {
  const { visit } = useKiosk();
  const t = useT();
  return (
    <Masthead
      size="compact"
      aside={
        <>
          <LanguageToggle />
          <BasketButton />
          <Button variant="quiet" onClick={() => visit.end()}>
            {t("visit.startOver")}
          </Button>
        </>
      }
    />
  );
}
