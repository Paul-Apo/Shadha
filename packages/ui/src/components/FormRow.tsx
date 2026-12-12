import type { ReactNode } from "react";
import { cx } from "../cx.js";

export interface FormRowProps {
  label: string;
  htmlFor: string;
  hint?: string;
  error?: string;
  children: ReactNode;
  className?: string;
}

/** An admin form row: label and hint on the start side, the control on the end side, a hairline under. */
export function FormRow({ label, htmlFor, hint, error, children, className }: FormRowProps) {
  return (
    <div
      className={cx(
        "grid grid-cols-[2fr_3fr] items-start gap-6 hairline-b border-line py-3",
        className,
      )}
    >
      <div className="flex flex-col gap-0.5 pt-1.5">
        <label htmlFor={htmlFor} className="type-body-strong text-ink">
          {label}
        </label>
        {hint && <p className="type-caption text-ink-muted">{hint}</p>}
      </div>
      <div className="flex flex-col gap-1">
        {children}
        {error && (
          <p role="alert" className="type-caption text-alert">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
