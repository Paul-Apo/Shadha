import type { ReactNode } from "react";
import { cx } from "../cx.js";
import type { Lang } from "../lang.js";
import { Divider } from "./Divider.js";
import { Eyebrow } from "./Eyebrow.js";
import { Price } from "./Price.js";

export interface OrderSlipProps {
  title: string;
  orderLabel: string;
  orderNo: string;
  items: { name: string; qty: number; price: number }[];
  totalLabel: string;
  total: number;
  /** Where to pay, such as "Pay Umm Saeed at the counter". */
  payAt: string;
  qr?: ReactNode;
  lang?: Lang;
  className?: string;
}

/** The hand-off slip: order number, the basket, the total and where to pay, with the recap QR. */
export function OrderSlip({
  title,
  orderLabel,
  orderNo,
  items,
  totalLabel,
  total,
  payAt,
  qr,
  lang = "en",
  className,
}: OrderSlipProps) {
  return (
    <section
      className={cx(
        "relative flex flex-col gap-4 bg-surface p-8 hairline border-line animate-rise",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-2 hairline border-gold/50"
      />
      <header className="flex items-start justify-between gap-6">
        <div className="flex flex-col gap-1">
          <Eyebrow>{title}</Eyebrow>
          <p className="type-caption text-ink-muted">{orderLabel}</p>
          <p className="type-h1 lining-nums text-ink">
            <bdi>{orderNo}</bdi>
          </p>
        </div>
        {qr}
      </header>
      <Divider variant="sadu" />
      <ul className="flex flex-col">
        {items.map((item) => (
          <li
            key={item.name}
            className="flex items-baseline justify-between gap-4 hairline-b border-line py-1.5"
          >
            <span className="type-body text-ink">
              {item.name}
              {item.qty > 1 && <span className="text-ink-muted"> × {item.qty}</span>}
            </span>
            <Price amount={item.price * item.qty} lang={lang} size="body" />
          </li>
        ))}
      </ul>
      <div className="flex items-baseline justify-between gap-4">
        <span className="type-label text-ink-muted">{totalLabel}</span>
        <Price amount={total} lang={lang} />
      </div>
      <p className="type-body-strong text-bronze-ink">{payAt}</p>
    </section>
  );
}
