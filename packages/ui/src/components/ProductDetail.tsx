import type { ReactNode } from "react";
import { cx } from "../cx.js";
import type { Lang } from "../lang.js";
import { Divider } from "./Divider.js";
import { Eyebrow } from "./Eyebrow.js";
import { Price } from "./Price.js";
import { ProductImage } from "./ProductImage.js";

export interface ProductDetailProps {
  name: string;
  /** The name in the other language, shown under the title. */
  altName?: { text: string; lang: Lang };
  category: string;
  price: number;
  description: string;
  details?: { label: string; value: string }[];
  maker: ReactNode;
  image?: { src?: string; alt?: string; placeholder?: ReactNode };
  actions?: ReactNode;
  lang?: Lang;
  className?: string;
}

/** The product page: a framed photo and the maker on the start side; name, price, story and facts on the end side. */
export function ProductDetail({
  name,
  altName,
  category,
  price,
  description,
  details = [],
  maker,
  image,
  actions,
  lang = "en",
  className,
}: ProductDetailProps) {
  return (
    <article className={cx("grid grid-cols-[4fr_6fr] items-start gap-12", className)}>
      <div className="flex flex-col gap-4">
        <ProductImage {...image} className="animate-fade" />
        <div className="animate-fade">{maker}</div>
      </div>
      <div className="flex flex-col gap-4 animate-rise">
        <div className="flex flex-col gap-2">
          <Eyebrow>{category}</Eyebrow>
          <h1 className="type-h1 text-ink">{name}</h1>
          {altName && (
            <p
              lang={altName.lang}
              dir={altName.lang === "ar" ? "rtl" : "ltr"}
              className="self-start type-h3 text-ink-muted"
            >
              {altName.text}
            </p>
          )}
        </div>
        <Price amount={price} lang={lang} />
        <Divider variant="sadu" draw />
        <p className="type-body text-ink">{description}</p>
        {details.length > 0 && (
          <dl className="flex flex-col">
            {details.map((row) => (
              <div
                key={row.label}
                className="flex items-baseline justify-between gap-3 hairline-b border-line py-1.5"
              >
                <dt className="type-label text-ink-muted">{row.label}</dt>
                <dd className="type-body text-ink text-end">{row.value}</dd>
              </div>
            ))}
          </dl>
        )}
        {actions && <div className="flex flex-wrap gap-3 pt-1">{actions}</div>}
      </div>
    </article>
  );
}
