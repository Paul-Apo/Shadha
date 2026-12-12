"use client";

import { useKioskStore } from "@/components/kiosk/KioskProvider";
import { useT } from "@/i18n/use-t";
import type { Locale } from "@/lib/locale";
import { cx } from "./cx";

/**
 * Arabic screens show Western digits (85 درهم) unless NEXT_PUBLIC_ARABIC_DIGITS=true,
 * which switches them to Arabic-Indic digits (٨٥ درهم). English always uses Western digits.
 */
export const ARABIC_DIGITS = process.env.NEXT_PUBLIC_ARABIC_DIGITS === "true";

const options = { minimumFractionDigits: 0, maximumFractionDigits: 2 } as const;
const western = new Intl.NumberFormat("en-US", options);
const arabicIndic = new Intl.NumberFormat("ar-AE-u-nu-arab", options);

/** Formats an AED amount exactly as given (no rounding beyond fils). */
export function formatAed(
  amount: number,
  locale: Locale = "en",
  arabicDigits = ARABIC_DIGITS,
): string {
  return (locale === "ar" && arabicDigits ? arabicIndic : western).format(amount);
}

/** A price in AED, with tabular figures so columns of prices line up. */
export function Price({ amount, className }: { amount: number; className?: string }) {
  const t = useT();
  const language = useKioskStore((s) => s.language);
  return (
    <bdi className={cx("font-bold whitespace-nowrap text-desert-ochre tabular-nums", className)}>
      {t("price.aed", { amount: formatAed(amount, language) })}
    </bdi>
  );
}
