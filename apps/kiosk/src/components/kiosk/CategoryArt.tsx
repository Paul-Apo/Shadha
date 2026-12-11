"use client";

import type { ProductCategory } from "@shada/shared";
import type { ReactNode } from "react";
import { useSvgId } from "@/components/ui/svg-id";

const INK = "var(--ink)";
const RED = "var(--sadu-red)";
const OCHRE = "var(--desert-ochre)";
const PAPER = "var(--aged-paper)";

const bottle = (
  <>
    <rect x="88" y="34" width="24" height="18" rx="3" fill={OCHRE} />
    <rect x="94" y="52" width="12" height="12" fill={INK} />
    <path
      d="M70 64 h60 l10 24 v52 a12 12 0 0 1 -12 12 h-56 a12 12 0 0 1 -12 -12 v-52 z"
      fill={RED}
    />
    <path d="M78 96 h44 v36 h-44 z" fill={PAPER} opacity="0.85" />
    <path d="M100 104 l10 10 -10 10 -10 -10 z" fill={OCHRE} />
  </>
);

const burner = (
  <>
    <path
      d="M100 30 c-10 14 10 18 0 34 c-8 -10 8 -16 0 -34"
      fill="none"
      stroke={INK}
      strokeWidth="4"
    />
    <path d="M60 70 h80 l-10 30 h-60 z" fill={RED} />
    <path d="M70 100 h60 v14 h-60 z" fill={OCHRE} />
    <path d="M80 114 h40 l12 36 h-64 z" fill={RED} />
    <path d="M92 124 l8 8 8 -8 -8 -8 z" fill={PAPER} />
    <rect x="62" y="150" width="76" height="8" fill={INK} />
  </>
);

const jar = (
  <>
    <rect x="76" y="40" width="48" height="16" rx="4" fill={INK} />
    <path
      d="M66 56 h68 a10 10 0 0 1 10 10 v74 a12 12 0 0 1 -12 12 h-64 a12 12 0 0 1 -12 -12 v-74 a10 10 0 0 1 10 -10 z"
      fill={OCHRE}
    />
    <path d="M56 88 h88 v28 h-88 z" fill={RED} />
    <path
      d="M70 102 l8 -8 8 8 -8 8 z M92 102 l8 -8 8 8 -8 8 z M114 102 l8 -8 8 8 -8 8 z"
      fill={PAPER}
    />
  </>
);

const wood = (
  <>
    <path d="M50 130 l40 -60 18 8 -40 60 z" fill={RED} />
    <path d="M86 140 l30 -76 18 6 -30 76 z" fill={OCHRE} />
    <path d="M120 134 l22 -50 16 6 -22 50 z" fill={INK} />
    <path d="M40 150 h120" stroke={INK} strokeWidth="6" />
  </>
);

const weave = (
  <>
    <path d="M50 60 h100 v90 h-100 z" fill={RED} />
    <path d="M50 80 h100 M50 130 h100" stroke={PAPER} strokeWidth="6" />
    <path d="M100 86 l20 19 -20 19 -20 -19 z" fill={OCHRE} />
    <path d="M100 96 l9 9 -9 9 -9 -9 z" fill={PAPER} />
    <path d="M60 105 l10 -10 10 10 -10 10 z M120 105 l10 -10 10 10 -10 10 z" fill={INK} />
  </>
);

const dates = (
  <>
    <path d="M44 110 h112 a56 40 0 0 1 -112 0 z" fill={RED} />
    <ellipse cx="80" cy="102" rx="14" ry="9" fill={INK} />
    <ellipse cx="104" cy="96" rx="14" ry="9" fill="#5a3a22" />
    <ellipse cx="126" cy="104" rx="14" ry="9" fill={INK} />
    <path d="M60 128 h80" stroke={OCHRE} strokeWidth="6" />
  </>
);

const ring = (
  <>
    <circle cx="100" cy="112" r="34" fill="none" stroke={OCHRE} strokeWidth="12" />
    <path d="M100 58 l16 16 -16 16 -16 -16 z" fill={RED} />
    <path d="M100 66 l8 8 -8 8 -8 -8 z" fill={PAPER} />
  </>
);

const ART: Record<ProductCategory, ReactNode> = {
  perfume_oil: bottle,
  attar: bottle,
  oud: wood,
  bakhoor: burner,
  dukhoon: burner,
  mukhammariyya: jar,
  craft: weave,
  food: dates,
  accessory: ring,
};

/**
 * A drawn stand-in for a product photo: a simple illustration of the category in the
 * palette, under a halftone dot screen like a newspaper print.
 */
export function CategoryArt({
  category,
  className,
}: {
  category: ProductCategory;
  className?: string;
}) {
  const dots = useSvgId("halftone");
  const fade = useSvgId("halftone-fade");
  return (
    <svg viewBox="0 0 200 180" role="img" aria-hidden="true" className={className}>
      <defs>
        <pattern
          id={dots}
          width="6"
          height="6"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <circle cx="3" cy="3" r="1.3" fill={INK} />
        </pattern>
        <radialGradient id={fade}>
          <stop offset="0" stopColor="white" stopOpacity="0" />
          <stop offset="1" stopColor="white" stopOpacity="1" />
        </radialGradient>
        <mask id={`${fade}-mask`}>
          <rect width="200" height="180" fill={`url(#${fade})`} />
        </mask>
      </defs>
      <rect width="200" height="180" fill="var(--dune-sand)" />
      <circle cx="150" cy="40" r="22" fill={OCHRE} opacity="0.5" />
      <path d="M0 160 C 60 130, 130 130, 200 150 V180 H0 Z" fill={PAPER} opacity="0.6" />
      {ART[category]}
      <rect
        width="200"
        height="180"
        fill={`url(#${dots})`}
        opacity="0.16"
        mask={`url(#${fade}-mask)`}
      />
    </svg>
  );
}
