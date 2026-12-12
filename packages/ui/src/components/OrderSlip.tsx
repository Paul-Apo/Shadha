import type { ReactNode } from "react";
import { cx } from "../cx.js";
import type { Lang } from "../lang.js";
import { Divider } from "./Divider.js";
import { Eyebrow } from "./Eyebrow.js";
import { Price } from "./Price.js";

export interface OrderSlipProps {
  /** A small heading above the order number; left out on compact slips. */
  title?: string;
  orderLabel: string;
  orderNo: string;
  /** Unit price; `total` overrides price × qty when the server gives the line total. */
  items: { name: string; qty: number; price: number; total?: number }[];
  totalLabel: string;
  total: number;
  /** Where to pay, such as "Pay Umm Saeed at the counter". */
  payAt: string;
  qr?: ReactNode;
  /** The maker's card, under where to pay. */
  children?: ReactNode;
  /**
   * "compact" sets the order number smaller, for several slips on one screen; "dense" also sets
   * the lines in caption size, for three or more.
   */
  size?: "kiosk" | "compact" | "dense";
  /**
   * "stack" reads top to bottom (one slip, or the phone). "row" lays the slip across the screen
   * in three columns: the order number and where to pay, the lines, and the maker.
   */
  layout?: "stack" | "row";
  lang?: Lang;
  arabicDigits?: boolean;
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
  children,
  size = "kiosk",
  layout = "stack",
  lang = "en",
  arabicDigits,
  className,
}: OrderSlipProps) {
  const dense = size === "dense";
  const compact = size === "compact" || dense;
  const row = layout === "row";
  const number = (
    <div className="flex flex-col gap-1">
      {title && <Eyebrow>{title}</Eyebrow>}
      <p className="type-caption text-ink-muted">{orderLabel}</p>
      <p
        className={cx(dense ? "type-h3" : compact ? "type-h2" : "type-h1", "lining-nums text-ink")}
      >
        <bdi>{orderNo}</bdi>
      </p>
    </div>
  );
  const lines = (
    <ul className="flex flex-col">
      {items.map((item) => (
        <li
          key={item.name}
          className={cx(
            "flex items-baseline justify-between gap-4 hairline-b border-line",
            dense ? "py-0" : compact ? "py-1" : "py-1.5",
          )}
        >
          <span className={cx(dense ? "type-caption" : "type-body", "text-ink")}>
            {item.name}
            {item.qty > 1 && (
              <span className="whitespace-nowrap text-ink-muted"> × {item.qty}</span>
            )}
          </span>
          <Price
            amount={item.total ?? item.price * item.qty}
            lang={lang}
            arabicDigits={arabicDigits}
            size={dense ? "caption" : "body"}
          />
        </li>
      ))}
    </ul>
  );
  const totalLine = (
    <div className="flex items-baseline justify-between gap-4">
      <span className="type-label text-ink-muted">{totalLabel}</span>
      <Price
        amount={total}
        lang={lang}
        arabicDigits={arabicDigits}
        size={dense ? "body" : "price"}
      />
    </div>
  );
  const pay = (
    <p className={cx(dense ? "type-caption" : "type-body-strong", "text-bronze-ink")}>{payAt}</p>
  );
  const frame = cx(
    "relative bg-surface hairline border-line animate-rise",
    dense ? "px-5 py-2" : compact ? "p-5" : "p-8",
    className,
  );
  const inset = (
    <span
      aria-hidden="true"
      className={cx(
        "pointer-events-none absolute hairline border-gold/50",
        dense ? "inset-1" : "inset-2",
      )}
    />
  );

  if (row) {
    return (
      <section
        className={cx(
          frame,
          "grid items-start",
          dense
            ? "grid-cols-[minmax(0,10fr)_minmax(0,17fr)_minmax(0,13fr)] gap-3"
            : "grid-cols-[minmax(0,2fr)_minmax(0,4fr)_minmax(0,4fr)] gap-5",
        )}
      >
        {inset}
        <div className={cx("flex flex-col", dense ? "gap-1" : "gap-3")}>
          {number}
          {pay}
          {qr}
        </div>
        <div className={cx("flex flex-col", dense ? "gap-1" : "gap-2")}>
          {lines}
          {totalLine}
        </div>
        <div className="min-w-0">{children}</div>
      </section>
    );
  }
  return (
    <section className={cx(frame, "flex flex-col", compact ? "gap-2" : "gap-4")}>
      {inset}
      <header className="flex items-start justify-between gap-6">
        {number}
        {qr}
      </header>
      {compact ? <Divider /> : <Divider variant="sadu" />}
      {lines}
      {totalLine}
      {pay}
      {children}
    </section>
  );
}
