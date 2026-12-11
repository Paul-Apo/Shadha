import type { ButtonHTMLAttributes } from "react";
import { cx } from "./cx";

export interface ChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  selected?: boolean;
  /** False for chips that act, not toggle (no aria-pressed). */
  toggle?: boolean;
}

/** A pill for filters and suggested questions; still a full 64 px touch target. */
export function Chip({
  selected = false,
  toggle = true,
  className,
  type = "button",
  ...props
}: ChipProps) {
  return (
    <button
      type={type}
      aria-pressed={toggle ? selected : undefined}
      className={cx(
        "inline-flex min-h-touch items-center gap-2 rounded-full border-2 px-6 text-body",
        "transition duration-100 active:scale-[0.96] active:brightness-90",
        "focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-desert-ochre",
        selected
          ? "border-sadu-red bg-sadu-red text-aged-paper"
          : "border-faded-ink bg-aged-paper text-ink",
        className,
      )}
      {...props}
    />
  );
}
