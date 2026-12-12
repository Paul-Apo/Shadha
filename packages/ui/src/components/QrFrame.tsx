import type { ReactNode } from "react";
import { cx } from "../cx.js";

const corner = "absolute size-3 border-gold";

/** Frames a QR code with four gold corner brackets and a caption beneath. */
export function QrFrame({
  children,
  caption,
  className,
}: {
  children: ReactNode;
  caption?: string;
  className?: string;
}) {
  return (
    <figure className={cx("flex flex-col items-center gap-2", className)}>
      <div className="relative bg-surface p-2.5">
        <span aria-hidden="true" className={cx(corner, "start-0 top-0 border-t border-s")} />
        <span aria-hidden="true" className={cx(corner, "end-0 top-0 border-t border-e")} />
        <span aria-hidden="true" className={cx(corner, "bottom-0 start-0 border-b border-s")} />
        <span aria-hidden="true" className={cx(corner, "bottom-0 end-0 border-b border-e")} />
        {children}
      </div>
      {caption && (
        <figcaption className="type-caption text-center text-ink-muted">{caption}</figcaption>
      )}
    </figure>
  );
}
