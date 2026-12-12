import type { ReactNode } from "react";
import { cx } from "../cx.js";

export interface ProductImageProps {
  src?: string;
  alt?: string;
  /** Shown when there is no photo yet. */
  placeholder?: ReactNode;
  ratio?: "portrait" | "square" | "landscape";
  className?: string;
}

const ratios = {
  portrait: "aspect-[4/5]",
  square: "aspect-square",
  landscape: "aspect-[4/3]",
} as const;

/**
 * A product photo, framed like a print: a soft sand ground and a gold hairline set in from the edge.
 * The photo eases in a touch on hover.
 */
export function ProductImage({
  src,
  alt = "",
  placeholder,
  ratio = "portrait",
  className,
}: ProductImageProps) {
  return (
    <figure className={cx("relative overflow-hidden bg-sunken", ratios[ratio], className)}>
      {src ? (
        <img
          src={src}
          alt={alt}
          className="size-full object-cover transition motion-drawn group-hover:scale-[1.03]"
        />
      ) : (
        <div className="size-full transition motion-drawn group-hover:scale-[1.03]">
          {placeholder}
        </div>
      )}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-2 hairline border-gold/60"
      />
    </figure>
  );
}
