"use client";

import { useState } from "react";
import { Button, Price, Rule } from "@/components/ui";
import { useT } from "@/i18n/use-t";
import { MAX_QTY, displayTotal } from "@/lib/store";
import { AskTheMaker } from "./AskTheMaker";
import { useKiosk, useKioskStore } from "./KioskProvider";
import { useCatalogLookup } from "./use-catalog";

function QtyButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled: boolean;
  children: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="flex size-touch items-center justify-center rounded-full border-2 border-ink text-h3 leading-none transition active:scale-90 active:bg-dune-sand disabled:opacity-30"
    >
      {children}
    </button>
  );
}

/**
 * The basket, sliding in from the inline end. Prices here are for display; the
 * API prices the order from the catalog at checkout.
 */
export function BasketDrawer() {
  const { store, visit } = useKiosk();
  const open = useKioskStore((s) => s.basketOpen);
  const basket = useKioskStore((s) => s.basket);
  const language = useKioskStore((s) => s.language);
  const catalog = useKioskStore((s) => s.catalog[language]);
  const lookup = useCatalogLookup();
  const t = useT();
  const [state, setState] = useState<"idle" | "busy" | "error">("idle");

  if (!open) return null;
  const close = () => {
    setState("idle");
    store.getState().setBasketOpen(false);
  };

  async function checkout() {
    setState("busy");
    const result = await visit.checkout();
    // On success the visit moves to the handoff slip and this drawer closes itself.
    setState(result && !result.ok ? "error" : "idle");
  }

  return (
    <div className="absolute inset-0 z-30 flex">
      <button
        type="button"
        aria-label={t("basket.close")}
        className="flex-1 animate-fade bg-ink/40"
        onClick={close}
      />
      <aside
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        // Move focus into the drawer when it opens, so keyboard and screen-reader users land in it.
        ref={(el) => el?.focus({ preventScroll: true })}
        onKeyDown={(e) => {
          if (e.key === "Escape") close();
        }}
        aria-label={t("basket.title")}
        className="flex w-[760px] animate-rise flex-col gap-6 outline-none border-s-[5px] border-double border-ink bg-aged-paper p-10 shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-h2 font-bold">{t("basket.title")}</h2>
          <Button variant="quiet" onClick={close}>
            {t("basket.close")}
          </Button>
        </div>
        <Rule />

        {basket.length === 0 ? (
          <p className="text-lead text-faded-ink">{t("basket.empty")}</p>
        ) : (
          <ul className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto">
            {basket.map((line) => {
              const product = lookup.get(line.productId);
              const name = product?.name ?? "…";
              return (
                <li
                  key={line.productId}
                  className="flex flex-col gap-3 border-b border-faded-ink/30 pb-6"
                >
                  <div className="flex items-baseline justify-between gap-4">
                    <span className="text-lead font-bold">{name}</span>
                    {product ? (
                      <Price amount={(Math.round(product.price_aed * 100) * line.qty) / 100} />
                    ) : null}
                  </div>
                  <div className="flex items-center gap-4">
                    <QtyButton
                      label={t("basket.decrease", { name })}
                      disabled={line.qty <= 1}
                      onClick={() => store.getState().setQuantity(line.productId, line.qty - 1)}
                    >
                      −
                    </QtyButton>
                    <span aria-live="polite" className="w-12 text-center text-h3 tabular-nums">
                      {line.qty}
                    </span>
                    <QtyButton
                      label={t("basket.increase", { name })}
                      disabled={line.qty >= MAX_QTY}
                      onClick={() => store.getState().setQuantity(line.productId, line.qty + 1)}
                    >
                      +
                    </QtyButton>
                    <Button
                      variant="quiet"
                      className="ms-auto"
                      onClick={() => store.getState().removeFromBasket(line.productId)}
                    >
                      {t("basket.remove")}
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {state === "error" ? <AskTheMaker /> : null}

        {basket.length > 0 ? (
          <div className="mt-auto flex flex-col gap-4">
            <Rule />
            <div className="flex items-baseline justify-between">
              <span className="text-h3 font-bold">{t("basket.total")}</span>
              <Price amount={displayTotal(basket, catalog)} className="text-h2" />
            </div>
            <p className="text-body text-faded-ink">{t("basket.totalNote")}</p>
            <Button
              className="min-h-24 text-h3"
              disabled={state === "busy"}
              onClick={() => void checkout()}
            >
              {t("basket.checkout")}
            </Button>
          </div>
        ) : null}
      </aside>
    </div>
  );
}
