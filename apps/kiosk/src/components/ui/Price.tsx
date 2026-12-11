"use client";

import { useT } from "@/i18n/use-t";
import { cx } from "./cx";

const amountFormat = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

/** Formats an AED amount exactly as given (no rounding beyond fils). */
export function formatAed(amount: number): string {
  return amountFormat.format(amount);
}

/** A price in AED, with tabular figures so columns of prices line up. */
export function Price({ amount, className }: { amount: number; className?: string }) {
  const t = useT();
  return (
    <bdi className={cx("font-bold whitespace-nowrap text-desert-ochre tabular-nums", className)}>
      {t("price.aed", { amount: formatAed(amount) })}
    </bdi>
  );
}
