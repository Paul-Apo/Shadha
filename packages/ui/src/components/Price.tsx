import { cx } from "../cx.js";
import type { Lang } from "../lang.js";

const western = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
const arabicIndic = new Intl.NumberFormat("ar-AE-u-nu-arab", { maximumFractionDigits: 2 });

export function formatAmount(amount: number, lang: Lang, arabicDigits = false): string {
  return (lang === "ar" && arabicDigits ? arabicIndic : western).format(amount);
}

export interface PriceProps {
  amount: number;
  lang?: Lang;
  arabicDigits?: boolean;
  /** "price" for the product's headline price, "body" inside lists and slips. */
  size?: "price" | "body" | "caption";
  className?: string;
}

/**
 * A price in AED, exactly as given. The figures carry it; the currency is a quiet label
 * ("AED 85" in English, "85 درهم" in Arabic).
 */
export function Price({
  amount,
  lang = "en",
  arabicDigits,
  size = "price",
  className,
}: PriceProps) {
  const figures = formatAmount(amount, lang, arabicDigits);
  const currency = (
    <span className="type-label text-ink-muted">{lang === "ar" ? "درهم" : "AED"}</span>
  );
  const number = (
    <span
      className={
        size === "price" ? "type-price" : size === "body" ? "type-body-strong" : "type-caption"
      }
    >
      {figures}
    </span>
  );
  // The space between the two keeps the text "AED 85" whole for screen readers and copy.
  return (
    <bdi className={cx("inline-flex items-baseline gap-1 whitespace-nowrap text-ink", className)}>
      {lang === "en" ? (
        <>
          {currency} {number}
        </>
      ) : (
        <>
          {number} {currency}
        </>
      )}
    </bdi>
  );
}
