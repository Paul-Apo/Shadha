"use client";

import type { ProductCategory } from "@shada/shared";
import { ProductImage as Frame, type ProductImageProps } from "@shada/ui";
import { ProductArt } from "./ProductArt";

/** The maker's photo when there is one, otherwise the drawn still life for its category. */
export function ProductImage({
  src,
  category,
  alt,
  ratio,
  badge,
  className,
}: {
  src: string | null;
  category: ProductCategory;
  alt: string;
  ratio?: ProductImageProps["ratio"];
  badge?: string;
  className?: string;
}) {
  return (
    <Frame
      src={src ?? undefined}
      alt={alt}
      ratio={ratio}
      badge={badge}
      placeholder={<ProductArt category={category} />}
      className={className}
    />
  );
}

/** The `image` prop for @shada/ui cards and detail pages. */
export function productImage(product: {
  image_url: string | null;
  category: ProductCategory;
  name: string;
}) {
  return {
    src: product.image_url ?? undefined,
    alt: product.name,
    placeholder: <ProductArt category={product.category} />,
  };
}
