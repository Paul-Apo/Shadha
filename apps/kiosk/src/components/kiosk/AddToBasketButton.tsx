"use client";

import { Button } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import { useT } from "@/i18n/use-t";
import { MAX_QTY } from "@/lib/store";
import { useKiosk, useKioskStore } from "./KioskProvider";

/** Adds one to the basket, shows the "added" toast and records an anonymous product_added. */
export function AddToBasketButton({
  productId,
  inStock,
  size = "normal",
  className,
}: {
  productId: string;
  inStock: boolean;
  size?: "normal" | "large";
  className?: string;
}) {
  const { store, visit } = useKiosk();
  const atMax = useKioskStore(
    (s) => (s.basket.find((l) => l.productId === productId)?.qty ?? 0) >= MAX_QTY,
  );
  const t = useT();

  if (!inStock) return null;
  return (
    <Button
      disabled={atMax}
      className={cx(size === "large" && "min-h-24 px-12 text-h3", className)}
      onClick={() => {
        const s = store.getState();
        s.addToBasket(productId);
        s.showToast(productId);
        void visit.track("product_added", productId);
      }}
    >
      {t("basket.add")}
    </Button>
  );
}
