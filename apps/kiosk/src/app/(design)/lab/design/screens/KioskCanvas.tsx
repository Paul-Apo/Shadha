import { cx, dirFor, type Lang } from "@shada/ui";
import type { ReactNode } from "react";

/** A 1920×1080 kiosk screen on the kiosk type preset. */
export function KioskCanvas({
  lang,
  children,
  className,
}: {
  lang: Lang;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      data-preset="kiosk"
      lang={lang}
      dir={dirFor(lang)}
      className={cx("relative h-135 w-240 overflow-hidden bg-canvas text-ink", className)}
    >
      {children}
    </div>
  );
}

/** The quiet top line every kiosk screen shares: the souq on the start side, the SAMPLE mark on the end. */
export function KioskTopLine({
  souq,
  sample,
  start,
}: {
  souq?: string;
  sample: string;
  start?: ReactNode;
}) {
  return (
    <header className="flex h-14 items-center justify-between px-16">
      <div className="flex items-center gap-4">
        {start}
        {souq && <span className="type-label text-bronze-ink">{souq}</span>}
      </div>
      <span className="type-label text-ink-muted">{sample}</span>
    </header>
  );
}
