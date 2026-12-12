import type { ReactNode } from "react";
import { cx } from "../cx.js";

export interface ToastProps {
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}

/** A short confirmation that floats in, such as "Added to your basket". */
export function Toast({ children, action, className }: ToastProps) {
  return (
    <div
      role="status"
      className={cx(
        "layer-toast flex items-center gap-4 rounded-card bg-surface px-4 py-2.5 shadow-lift",
        "hairline-s border-gold animate-rise",
        className,
      )}
    >
      <p className="type-body text-ink">{children}</p>
      {action}
    </div>
  );
}
