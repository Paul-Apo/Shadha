import type { ReactNode } from "react";
import { cx } from "../cx.js";
import type { Lang } from "../lang.js";
import { Price } from "./Price.js";
import { ProductImage } from "./ProductImage.js";

export interface ProductCardProps {
  name: string;
  category: string;
  price: number;
  maker: string;
  lang?: Lang;
  image?: { src?: string; alt?: string; placeholder?: ReactNode };
  /** A note in the maker's words, such as "Made this week". */
  note?: string;
  onSelect?: () => void;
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
  onSelect,
  className,
}: ProductCardProps) {
  const body = (
    <>
      <ProductImage {...image} />
      <div className="flex flex-col gap-1 pt-2">
        <div className="flex items-baseline justify-between gap-2">
          <span className="type-label text-bronze-ink">{category}</span>
          <Price amount={price} lang={lang} size="body" />
        </div>
        <h3 className="type-h3 text-ink">{name}</h3>
        <p className="type-caption text-ink-muted">{maker}</p>
        {note && <p className="type-caption text-bronze-ink">{note}</p>}
      </div>
    </>
  );
  const frame = cx("group flex flex-col text-start animate-rise", className);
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
