import type { InputHTMLAttributes } from "react";
import { cx } from "../cx.js";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
}

/** A text field drawn as a single hairline on a sunken ground; the line turns bronze when focused. */
export function Input({ invalid, className, ...props }: InputProps) {
  return (
    <input
      aria-invalid={invalid || undefined}
      className={cx(
        "w-full rounded-soft bg-sunken/60 px-2 py-1.5 type-body text-ink placeholder:text-ink-muted",
        "hairline-b transition motion-calm outline-none",
        "focus:bg-surface focus:border-bronze focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bronze",
        invalid ? "border-alert" : "border-line",
        className,
      )}
      {...props}
    />
  );
}
