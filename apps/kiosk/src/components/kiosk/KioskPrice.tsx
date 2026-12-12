"use client";

import { Price } from "@shada/ui";
import { ARABIC_DIGITS } from "@/lib/price";
import { useKioskStore } from "./KioskProvider";

/** A price in AED in the visit's language, exactly as the catalog gives it. */
export function KioskPrice({
  amount,
  size,
  className,
}: {
  amount: number;
  size?: "price" | "body";
  className?: string;
}) {
  const language = useKioskStore((s) => s.language);
  return (
    <Price
      amount={amount}
      lang={language}
      arabicDigits={ARABIC_DIGITS}
      size={size}
      className={className}
    />
  );
}
