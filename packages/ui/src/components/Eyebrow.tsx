import type { ReactNode } from "react";
import { cx } from "../cx.js";

/** A section opener: a short gold rule and a small label. */
export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cx("flex items-center gap-2 type-label text-bronze-ink", className)}>
      <span aria-hidden="true" className="h-px w-5 bg-gold" />
      {children}
    </p>
  );
}
