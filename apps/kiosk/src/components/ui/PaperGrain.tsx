"use client";

import { cx } from "./cx";
import { useSvgId } from "./svg-id";

/** A faint newsprint grain laid over the page. Purely decorative and never catches touches. */
export function PaperGrain({ className }: { className?: string }) {
  const id = useSvgId("grain");
  return (
    <svg
      aria-hidden="true"
      className={cx(
        "pointer-events-none absolute inset-0 size-full opacity-[0.09] mix-blend-multiply",
        className,
      )}
    >
      <filter id={id}>
        <feTurbulence
          type="fractalNoise"
          baseFrequency="0.85"
          numOctaves="3"
          stitchTiles="stitch"
        />
        <feColorMatrix type="saturate" values="0" />
      </filter>
      <rect width="100%" height="100%" filter={`url(#${id})`} />
    </svg>
  );
}
