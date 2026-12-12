import type { ReactNode } from "react";
import { cx } from "../cx.js";

export interface CaptionStripProps {
  state: "listening" | "heard" | "speaking";
  label: string;
  text?: string;
  action?: ReactNode;
  className?: string;
}

/** The live line under the camel: what it is hearing, or what it heard, with a slow breathing rule. */
export function CaptionStrip({ state, label, text, action, className }: CaptionStripProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cx(
        "flex items-center gap-4 hairline-t border-line pt-2.5 animate-fade",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cx(
          "h-6 w-px shrink-0 bg-bronze",
          state === "listening" && "animate-shimmer",
          state === "speaking" && "bg-gold",
        )}
      />
      <p className="flex min-w-0 flex-1 items-baseline gap-2">
        <span className="type-label shrink-0 text-bronze-ink">{label}</span>
        {text && <span className="type-body truncate text-ink">{text}</span>}
      </p>
      {action}
    </div>
  );
}
