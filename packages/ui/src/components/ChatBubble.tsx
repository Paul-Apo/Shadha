import type { ReactNode } from "react";
import { cx } from "../cx.js";

export interface ChatBubbleProps {
  from: "camel" | "visitor";
  /** A small label above the text, such as "Shada" or "You". */
  label: string;
  children?: ReactNode;
  /** Shows three soft dots while the camel is thinking. */
  pending?: boolean;
  /** "kiosk" reads from across the stall; "compact" (28 px) keeps a long conversation in view. */
  size?: "kiosk" | "compact";
  className?: string;
}

/**
 * One turn of the conversation. Both voices use the same body size; they differ only by side,
 * tone and label: the camel speaks from the start side as open text beside a gold rule,
 * the visitor answers from the end side in a sand box.
 */
export function ChatBubble({
  from,
  label,
  children,
  pending,
  size = "kiosk",
  className,
}: ChatBubbleProps) {
  const camel = from === "camel";
  return (
    <div
      className={cx(
        "flex max-w-[80%] flex-col gap-0.5 animate-rise",
        camel ? "self-start items-start" : "self-end items-end",
        className,
      )}
    >
      <span className={cx("type-label", camel ? "text-bronze-ink" : "text-ink-muted")}>
        {label}
      </span>
      <div
        className={cx(
          size === "kiosk" ? "type-body" : "type-caption",
          "text-ink",
          camel ? "hairline-s border-gold py-0.5 ps-3" : "rounded-card bg-sunken px-3 py-1.5",
        )}
      >
        {pending ? (
          <span aria-label="…" className="inline-flex gap-1.5 py-1">
            {[0, 1, 2].map((dot) => (
              <span
                key={dot}
                className="size-1.5 rounded-round bg-ink-muted animate-shimmer"
                style={{ animationDelay: `${dot * 200}ms` }}
              />
            ))}
          </span>
        ) : (
          children
        )}
      </div>
    </div>
  );
}
