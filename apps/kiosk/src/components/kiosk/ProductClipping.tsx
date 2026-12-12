"use client";

import type { ProductSummary } from "@shada/shared";
import type { ReactNode } from "react";
import { Clipping, Price, SampleStamp } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import { useT } from "@/i18n/use-t";
import type { ProductOrigin } from "@/lib/store";
import { AddToBasketButton } from "./AddToBasketButton";
import { useKiosk, useKioskStore } from "./KioskProvider";
import { ProductImage } from "./ProductImage";

/** A product as a newspaper cutting: tap the picture or name to open it, or add it straight away. */
export function ProductClipping({
  product,
  from,
  reason,
  tilt = "none",
  layout = "card",
}: {
  product: ProductSummary;
  from: ProductOrigin;
  /** Replaces the plain price with a reason line (recommendations). */
  reason?: ReactNode;
  tilt?: "left" | "right" | "none";
  /** "row" puts the picture beside the text, for recommendations side by side. */
  layout?: "card" | "row";
}) {
  const { store } = useKiosk();
  const t = useT();
  // The name in the other script, when that catalog is loaded (it loads in the background).
  const other = useKioskStore((s) => (s.language === "ar" ? "en" : "ar"));
  const otherName = useKioskStore((s) => s.catalog[other]?.find((p) => p.id === product.id)?.name);
  return (
    <Clipping
      tilt={tilt}
      className={cx(
        "flex h-full animate-rise gap-4",
        layout === "row" ? "flex-col p-6" : "flex-col",
      )}
    >
      <button
        type="button"
        className={cx(
          "gap-4 text-start transition active:scale-[0.98] active:opacity-80",
          "focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-desert-ochre",
          layout === "row" ? "grid grid-cols-[220px_minmax(0,1fr)] items-start" : "flex flex-col",
        )}
        onClick={() => store.getState().setView({ name: "product", productId: product.id, from })}
      >
        <div className="relative row-span-2">
          <ProductImage src={product.image_url} category={product.category} alt="" />
          {product.is_sample ? (
            <SampleStamp className={cx("absolute end-3 top-3", layout === "row" && "scale-75")} />
          ) : null}
        </div>
        <div>
          <h3 className="text-h3 leading-tight font-bold">{product.name}</h3>
          {otherName ? (
            <p lang={other} className="text-body text-faded-ink">
              {otherName}
            </p>
          ) : null}
        </div>
        {reason ?? <Price amount={product.price_aed} className="text-lead" />}
      </button>
      {product.in_stock ? (
        <AddToBasketButton productId={product.id} inStock className="mt-auto self-start" />
      ) : (
        <p className="mt-auto text-body text-faded-ink">{t("product.outOfStock")}</p>
      )}
    </Clipping>
  );
}
