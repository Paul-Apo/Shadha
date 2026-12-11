"use client";

import { useT } from "@/i18n/use-t";
import { cx } from "./cx";

/** A rubber-stamp "SAMPLE" mark, shown on anything the catalog flags as sample data. */
export function SampleStamp({ className }: { className?: string }) {
  const t = useT();
  return (
    <span
      className={cx(
        "pointer-events-none inline-block -rotate-6 border-4 border-double border-sadu-red px-4 py-1",
        "text-body font-bold tracking-[0.2em] text-sadu-red uppercase opacity-85",
        className,
      )}
    >
      {t("stamp.sample")}
    </span>
  );
}
