"use client";

import { useState } from "react";
import { Button } from "@shada/ui";
import { useT } from "@/i18n/use-t";
import { MAX_QTY, displayTotal } from "@/lib/store";
import { AskTheMaker } from "./AskTheMaker";
import { KioskPrice } from "./KioskPrice";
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
      className="grid size-8 place-items-center rounded-round hairline border-bronze type-h3 text-bronze-ink transition motion-quick active:scale-95 active:bg-sunken disabled:opacity-30"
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
    <div className="layer-overlay absolute inset-0 flex">
      <button
        type="button"
        aria-label={t("basket.close")}
        className="flex-1 animate-fade bg-ink/30"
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
        className="relative flex w-95 animate-rise flex-col gap-6 bg-surface px-10 py-8 shadow-lift outline-none hairline-s border-gold"
      >
        <div className="flex items-end justify-between">
          <h2 className="type-h2 text-ink">{t("basket.title")}</h2>
          <Button variant="ghost" onClick={close}>
            {t("basket.close")}
          </Button>
        </div>

        {basket.length === 0 ? (
          <p className="type-body text-ink-muted">{t("basket.empty")}</p>
        ) : (
          <ul className="flex min-h-0 flex-1 flex-col overflow-y-auto hairline-t border-line">
            {basket.map((line) => {
              const product = lookup.get(line.productId);
              const name = product?.name ?? "…";
              return (
                <li
                  key={line.productId}
                  className="flex flex-col gap-2 hairline-b border-line py-4"
                >
                  <div className="flex items-baseline justify-between gap-4">
                    <span className="type-h3 text-ink">{name}</span>
                    {product ? (
                      <KioskPrice
                        size="body"
                        amount={(Math.round(product.price_aed * 100) * line.qty) / 100}
                      />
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
                    <span aria-live="polite" className="w-8 text-center type-h3 lining-nums">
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
                      variant="ghost"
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
          <div className="mt-auto flex flex-col gap-3">
            <div className="flex items-baseline justify-between">
              <span className="type-label text-ink-muted">{t("basket.total")}</span>
              <span data-testid="basket-total">
                <KioskPrice amount={displayTotal(basket, catalog)} />
              </span>
            </div>
            <p className="type-caption text-ink-muted">{t("basket.totalNote")}</p>
            <Button
              className="min-h-12"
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
