"use client";

import type { ProductSummary } from "@shada/shared";
import { ProductCard, cx } from "@shada/ui";
import { useT } from "@/i18n/use-t";
import type { ProductOrigin } from "@/lib/store";
import { AddToBasketButton } from "./AddToBasketButton";
import { useKiosk, useKioskStore } from "./KioskProvider";
import { productImage } from "./ProductImage";

/** The editorial card for a product, in the visit's language, from catalog fields only. */
export function KioskProductCard({
  product,
  note,
  ratio = "portrait",
  layout,
  onSelect,
  className,
}: {
  product: ProductSummary;
  /** Replaces the maker's note; null shows none. */
  note?: string | null;
  ratio?: "portrait" | "square" | "landscape";
  layout?: "stack" | "row";
  onSelect?: () => void;
  className?: string;
}) {
  const t = useT();
  const language = useKioskStore((s) => s.language);
  return (
    <ProductCard
      lang={language}
      name={product.name}
      category={t(`category.${product.category}`)}
      price={product.price_aed}
      maker={product.maker_name}
      note={note === null ? undefined : (note ?? product.featured_note ?? undefined)}
      badge={
        product.is_sample ? t(product.image_url ? "photo.illustrative" : "stamp.sample") : undefined
      }
      image={{ ...productImage(product), alt: "", ratio }}
      layout={layout}
      onSelect={onSelect}
      className={className}
    />
  );
}

/** A card that opens the product page, with "Add to basket" (or why not) beneath it. */
export function ProductTile({
  product,
  from,
  note,
  ratio,
  layout,
  className,
}: {
  product: ProductSummary;
  from: ProductOrigin;
  /** Replaces the maker's note, such as a recommendation's reason. */
  /** Replaces the maker's note; null shows none. */
  note?: string | null;
  ratio?: "portrait" | "square" | "landscape";
  layout?: "stack" | "row";
  className?: string;
}) {
  const { store } = useKiosk();
  const t = useT();
  return (
    <div className={cx("flex h-full flex-col gap-3", className)}>
      <KioskProductCard
        product={product}
        note={note}
        ratio={ratio}
        layout={layout}
        onSelect={() => store.getState().setView({ name: "product", productId: product.id, from })}
      />
      <div className={layout === "row" ? "ps-23" : "mt-auto"}>
        {product.in_stock ? (
          <AddToBasketButton productId={product.id} inStock variant="secondary" />
        ) : (
          <p className="type-caption text-ink-muted">{t("product.outOfStock")}</p>
        )}
      </div>
    </div>
  );
}
