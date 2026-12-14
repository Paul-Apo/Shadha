"use client";

import { Button } from "@shada/ui";
import { useT } from "@/i18n/use-t";
import { useVoiceGuide } from "@/voice/VoiceGuide";
import { MAX_QTY } from "@/lib/store";
import { useKiosk, useKioskStore } from "./KioskProvider";

/** Adds one to the basket, shows the "added" toast and records an anonymous product_added. */
export function AddToBasketButton({
  productId,
  inStock,
  variant = "primary",
  className,
}: {
  productId: string;
  inStock: boolean;
  variant?: "primary" | "secondary";
  className?: string;
}) {
  const { store, visit } = useKiosk();
  const guide = useVoiceGuide();
  const atMax = useKioskStore(
    (s) => (s.basket.find((l) => l.productId === productId)?.qty ?? 0) >= MAX_QTY,
  );
  const t = useT();

  if (!inStock) return null;
  return (
    <Button
      variant={variant}
      disabled={atMax}
      className={className}
      onClick={() => {
        const s = store.getState();
        s.addToBasket(productId);
        s.showToast(productId);
        if (!s.basket.length && guide?.status === "connected")
          guide.announce(t("counter.added"), false);
        void visit.track("product_added", productId);
      }}
    >
      {t("basket.add")}
    </Button>
  );
}
