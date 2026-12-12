import type { InputHTMLAttributes } from "react";
import { cx } from "../cx.js";

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "size"> {
  invalid?: boolean;
  /** "compact" (28 px text, shorter) for a field tucked into a toolbar. */
  size?: "kiosk" | "compact";
}

/** A text field drawn as a single hairline on a sunken ground; the line turns bronze when focused. */
export function Input({ invalid, size = "kiosk", className, ...props }: InputProps) {
  return (
    <input
      aria-invalid={invalid || undefined}
      className={cx(
        "w-full rounded-soft bg-sunken/60 px-2 text-ink placeholder:text-ink-muted",
        size === "kiosk" ? "py-1.5 type-body" : "py-1 type-caption",
        "hairline-b transition motion-calm outline-none",
        "focus:bg-surface focus:border-bronze focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bronze",
        invalid ? "border-alert" : "border-line",
        className,
      )}
      {...props}
    />
  );
}
