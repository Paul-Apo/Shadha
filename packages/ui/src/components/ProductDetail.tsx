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
  image?: {
    src?: string;
    alt?: string;
    placeholder?: ReactNode;
    ratio?: "portrait" | "square" | "landscape";
  };
  actions?: ReactNode;
  /** Further sections in the maker's words (story, how to use, questions), under the facts. */
  children?: ReactNode;
  /** A quiet mark on the photo, such as "SAMPLE". */
  badge?: string;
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
  children,
  badge,
  lang = "en",
  className,
}: ProductDetailProps) {
  return (
    <article className={cx("grid grid-cols-[4fr_6fr] items-start gap-12", className)}>
      <div className="flex flex-col gap-4">
        <ProductImage {...image} badge={badge} className="animate-fade" />
        <div className="animate-fade">{maker}</div>
      </div>
      <div className="flex flex-col gap-4 animate-rise">
        <div className="flex flex-col gap-2">
          <Eyebrow>{category}</Eyebrow>
          <h2 className="type-h1 text-ink">{name}</h2>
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
        {/* The actions sit by the price, in reach without scrolling on the kiosk. */}
        {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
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
                <dd dir="auto" className="type-body text-ink">
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>
        )}
        {children}
      </div>
    </article>
  );
}
