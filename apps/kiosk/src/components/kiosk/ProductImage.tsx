"use client";

import type { ProductCategory } from "@shada/shared";
import Image from "next/image";
import { cx } from "@/components/ui/cx";
import { CategoryArt } from "./CategoryArt";

/** The maker's photo when there is one, otherwise the drawn category placeholder. */
export function ProductImage({
  src,
  category,
  alt,
  className,
}: {
  src: string | null;
  category: ProductCategory;
  alt: string;
  className?: string;
}) {
  return (
    <div className={cx("relative aspect-[10/9] w-full overflow-hidden bg-dune-sand", className)}>
      {src ? (
        <>
          {/* Maker photos come from Supabase Storage; shown as-is, no resizing service. */}
          <Image src={src} alt={alt} fill unoptimized className="object-cover sepia-[0.15]" />
          {/* A light halftone screen so photos sit in the newspaper style. */}
          <div className="absolute inset-0 bg-[radial-gradient(rgb(35_31_26/0.18)_1px,transparent_1.4px)] bg-[length:6px_6px] mix-blend-multiply" />
        </>
      ) : (
        <CategoryArt category={category} className="size-full" />
      )}
    </div>
  );
}
