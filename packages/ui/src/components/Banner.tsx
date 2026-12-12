import type { ReactNode } from "react";
import { cx } from "../cx.js";

export interface BannerProps {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}

/** A calm notice across the top, used when the kiosk is offline. Never red, never flashing. */
export function Banner({ title, children, action, className }: BannerProps) {
  return (
    <div
      role="status"
      className={cx(
        "layer-banner flex items-center gap-4 bg-sunken px-6 py-2.5 hairline-b border-line animate-fade",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="size-1.5 shrink-0 rounded-round bg-bronze animate-shimmer"
      />
      <p className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-3">
        <span className="type-body-strong text-ink">{title}</span>
        {children && <span className="type-body text-ink-muted">{children}</span>}
      </p>
      {action}
    </div>
  );
}
