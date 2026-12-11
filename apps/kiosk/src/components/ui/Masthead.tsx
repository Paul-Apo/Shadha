"use client";

import type { ReactNode } from "react";
import { useT } from "@/i18n/use-t";
import { cx } from "./cx";
import { Rule } from "./Rule";
import { SaduBorder } from "./SaduBorder";

/** "Shada · شذى — The Al Dhafra Souq Gazette", with a sadu strip above and a double rule below. */
export function Masthead({
  size = "full",
  aside,
  className,
}: {
  size?: "full" | "compact";
  /** Controls shown at the end of the masthead (language, basket). */
  aside?: ReactNode;
  className?: string;
}) {
  const t = useT();
  return (
    <header className={cx("w-full", className)}>
      <SaduBorder height={size === "full" ? 32 : 20} />
      <div className="flex items-center gap-8 px-12 py-4">
        <h1
          className={cx(
            "flex-1 font-bold tracking-tight text-ink",
            size === "full" ? "text-masthead text-center" : "text-h2 text-start",
          )}
        >
          <span lang="en" className="font-headline">
            Shada
          </span>{" "}
          ·{" "}
          <span lang="ar" className="font-masthead-ar">
            شذى
          </span>{" "}
          — {t("masthead.title")}
        </h1>
        {aside ? <div className="flex shrink-0 items-center gap-4">{aside}</div> : null}
      </div>
      <Rule />
    </header>
  );
}
