import type { ButtonHTMLAttributes } from "react";
import { cx } from "../cx.js";

export interface ChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  selected?: boolean;
  size?: "kiosk" | "compact";
}

/** A suggestion or filter: a hairline-framed phrase. Selected chips take the bronze line. */
export function Chip({ selected, size = "kiosk", className, children, ...props }: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cx(
        "inline-flex items-center gap-1.5 rounded-soft hairline text-start",
        "cursor-pointer transition motion-calm active:scale-[0.98]",
        "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-bronze",
        size === "kiosk" ? "min-h-8 px-3 type-body" : "min-h-5 px-2 type-caption",
        selected
          ? "border-bronze bg-surface text-bronze-ink"
          : "border-line text-ink hover:border-bronze hover:bg-surface",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
