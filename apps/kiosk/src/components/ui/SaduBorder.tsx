"use client";

import { cx } from "./cx";
import { useSvgId } from "./svg-id";

/**
 * A strip of sadu-style weaving: red diamonds with ochre and white inlays on black.
 * The motif is symmetrical, so it reads the same in both directions.
 */
export function SaduBorder({ height = 32, className }: { height?: number; className?: string }) {
  const id = useSvgId("sadu");
  return (
    <svg
      aria-hidden="true"
      className={cx("block w-full", className)}
      height={height}
      preserveAspectRatio="none"
    >
      <defs>
        <pattern id={id} width={40 * (height / 32)} height={height} patternUnits="userSpaceOnUse">
          <g transform={`scale(${height / 32})`}>
            <rect width="40" height="32" fill="var(--ink)" />
            <rect y="2" width="40" height="2" fill="var(--aged-paper)" />
            <rect y="28" width="40" height="2" fill="var(--aged-paper)" />
            <polygon points="0,7 6,16 0,25" fill="var(--desert-ochre)" />
            <polygon points="40,7 34,16 40,25" fill="var(--desert-ochre)" />
            <polygon points="20,6 33,16 20,26 7,16" fill="var(--sadu-red)" />
            <polygon points="20,10.5 26,16 20,21.5 14,16" fill="var(--aged-paper)" />
            <polygon points="20,13.5 23,16 20,18.5 17,16" fill="var(--desert-ochre)" />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}
