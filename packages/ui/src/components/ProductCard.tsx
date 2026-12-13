import type { ReactNode } from "react";
import { cx } from "../cx.js";
import type { Lang } from "../lang.js";
import { Price } from "./Price.js";
import { ProductImage } from "./ProductImage.js";

export interface ProductCardProps {
  name: string;
  category: string;
  price: number;
  maker?: string;
  lang?: Lang;
  image?: {
    src?: string;
    alt?: string;
    placeholder?: ReactNode;
    ratio?: "portrait" | "square" | "landscape";
  };
  /** A note in the maker's words, such as "Made this week". */
  note?: string;
  /** A quiet mark on the photo, such as "SAMPLE". */
  badge?: string;
  onSelect?: () => void;
  /** "row" sets a small square photo beside the words, for a column beside the conversation. */
  layout?: "stack" | "row";
  className?: string;
}

/** An editorial product card: image first, then a quiet category and price line, the name and the maker. */
export function ProductCard({
  name,
  category,
  price,
  maker,
  lang = "en",
  image,
  note,
  badge,
  onSelect,
  layout = "stack",
  className,
}: ProductCardProps) {
  const row = layout === "row";
  const body = (
    <>
      <ProductImage
        {...image}
        ratio={row ? "square" : image?.ratio}
        badge={row && !image?.src ? undefined : badge}
      />
      <div className={cx("flex min-w-0 flex-col gap-1", !row && "pt-2")}>
        <div className="flex items-baseline justify-between gap-2">
          <span className="type-label text-bronze-ink">{category}</span>
          <Price amount={price} lang={lang} size="body" />
        </div>
        <h3 className="type-h3 text-ink">{name}</h3>
        {maker && <p className="type-caption text-ink-muted">{maker}</p>}
        {note && <p className="type-caption text-bronze-ink">{note}</p>}
      </div>
    </>
  );
  const frame = cx(
    "group text-start animate-rise",
    row ? "grid grid-cols-[10rem_minmax(0,1fr)] items-start gap-3" : "flex flex-col",
    className,
  );
  return onSelect ? (
    <button
      type="button"
      onClick={onSelect}
      className={cx(
        frame,
        "cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-bronze",
      )}
    >
      {body}
    </button>
  ) : (
    <article className={frame}>{body}</article>
  );
}
