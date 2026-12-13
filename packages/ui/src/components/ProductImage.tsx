import type { ReactNode } from "react";
import { cx } from "../cx.js";

export interface ProductImageProps {
  src?: string;
  alt?: string;
  /** Shown when there is no photo yet. */
  placeholder?: ReactNode;
  ratio?: "portrait" | "square" | "landscape";
  /** A quiet mark in the corner, such as "SAMPLE". */
  badge?: string;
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
  badge,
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
          {placeholder ?? <ProductPlaceholder name={alt} />}
        </div>
      )}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-2 hairline border-gold/60"
      />
      {badge && (
        <span className="absolute end-4 top-4 bg-surface/90 px-1.5 type-label text-ink-muted">
          {badge}
        </span>
      )}
    </figure>
  );
}

/** Set inside the photo frame so the gold hairline is shared with the real photos. */
export function ProductPlaceholder({ name }: { name: string }) {
  return (
    <div
      aria-hidden="true"
      className="grid size-full place-items-center bg-surface p-4 text-center type-body text-bronze-ink wrap-anywhere"
    >
      {name}
    </div>
  );
}
