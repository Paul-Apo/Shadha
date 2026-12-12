"use client";

import { useId } from "react";
import { cx } from "../cx.js";

export interface DividerProps {
  variant?: "hairline" | "sadu" | "mashrabiya";
  /** Draws the line in from the centre when it first appears. */
  draw?: boolean;
  className?: string;
}

/** A small Sadu diamond row: woven, symmetrical, in gold linework only. */
function Sadu() {
  return (
    <svg aria-hidden="true" viewBox="18 0 84 16" className="h-3 w-16 shrink-0 text-gold">
      <g fill="none" stroke="currentColor" strokeWidth="1">
        <path d="M44 8 52 2 60 8 52 14Z M60 8 68 2 76 8 68 14Z" />
        <path d="M56 8 60 5 64 8 60 11Z" fill="currentColor" />
        <path d="M30 8 36 4 42 8 36 12Z M78 8 84 4 90 8 84 12Z" />
        <path d="M20 8h6M94 8h6" />
      </g>
    </svg>
  );
}

/** A mashrabiya lattice band: interlocking eight-point stars, drawn as a repeating hairline. */
function Mashrabiya() {
  const id = `m${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <svg aria-hidden="true" className="block h-3 w-full text-gold">
      <defs>
        <pattern id={id} width="24" height="24" patternUnits="userSpaceOnUse">
          <g fill="none" stroke="currentColor" strokeWidth="0.75">
            <path d="M12 3 15 9 21 12 15 15 12 21 9 15 3 12 9 9Z" />
            <path d="M0 0 3 3M24 0 21 3M0 24 3 21M24 24 21 21" />
            <rect x="9.5" y="9.5" width="5" height="5" transform="rotate(45 12 12)" />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}

/** A divider: a gold hairline, or a hairline with a Sadu centre, or a mashrabiya band. Use sparingly. */
export function Divider({ variant = "hairline", draw = false, className }: DividerProps) {
  const line = cx("h-px flex-1 bg-gold", draw && "animate-draw");
  if (variant === "mashrabiya") {
    return (
      <div role="separator" className={cx("w-full opacity-70", draw && "animate-fade", className)}>
        <Mashrabiya />
      </div>
    );
  }
  return (
    <div role="separator" className={cx("flex w-full items-center gap-1", className)}>
      <span
        className={cx(line, variant === "sadu" ? "origin-right rtl:origin-left" : "origin-center")}
      />
      {variant === "sadu" && <Sadu />}
      {variant === "sadu" && <span className={cx(line, "origin-left rtl:origin-right")} />}
    </div>
  );
}
