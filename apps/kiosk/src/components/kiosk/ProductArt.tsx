import type { ProductCategory } from "@shada/shared";
import type { ReactNode } from "react";

/**
 * Still-life drawings that stand in for a product photo until the maker adds one.
 * Drawn in colour roles, like everything else on screen.
 */
export type ArtKind = "perfume" | "bakhoor" | "dates" | "pouch";

const KIND: Record<ProductCategory, ArtKind> = {
  perfume_oil: "perfume",
  attar: "perfume",
  oud: "perfume",
  bakhoor: "bakhoor",
  dukhoon: "bakhoor",
  mukhammariyya: "bakhoor",
  food: "dates",
  craft: "pouch",
  accessory: "pouch",
};

function Plinth() {
  return (
    <g>
      <ellipse cx="200" cy="430" rx="150" ry="14" className="fill-ink/10" />
      <rect x="70" y="360" width="260" height="70" className="fill-surface" />
      <path d="M70 360h260" className="stroke-gold" strokeWidth="1" />
    </g>
  );
}

function Arch() {
  return <path d="M90 500V170a110 110 0 0 1 220 0V500Z" className="fill-canvas/70" />;
}

const objects: Record<ArtKind, ReactNode> = {
  perfume: (
    <g>
      <rect x="160" y="230" width="80" height="130" rx="6" className="fill-bronze/85" />
      <rect
        x="172"
        y="244"
        width="56"
        height="102"
        rx="3"
        className="fill-none stroke-gold"
        strokeWidth="1"
      />
      <rect x="186" y="206" width="28" height="26" className="fill-ink/75" />
      <path d="M200 150c18 18 18 40 0 56-18-16-18-38 0-56Z" className="fill-gold/80" />
      <rect x="252" y="300" width="40" height="60" rx="4" className="fill-ink/60" />
      <rect x="262" y="284" width="20" height="16" className="fill-gold/70" />
    </g>
  ),
  bakhoor: (
    <g>
      <path d="M160 360l14-60h52l14 60Z" className="fill-ink/70" />
      <rect x="150" y="262" width="100" height="40" className="fill-bronze/85" />
      <path d="M150 262h100M150 302h100" className="stroke-gold" strokeWidth="1" />
      <path d="M168 274h64v16h-64Z" className="fill-none stroke-gold/80" strokeWidth="1" />
      <path
        d="M200 250c-14-20 14-30 0-50s14-30 0-50M214 248c-8-14 10-22 0-36"
        className="fill-none stroke-ink/35"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </g>
  ),
  dates: (
    <g>
      <path d="M110 300h180c0 40-40 60-90 60s-90-20-90-60Z" className="fill-bronze/85" />
      <path d="M110 300h180" className="stroke-gold" strokeWidth="1" />
      {[
        [150, 290],
        [180, 282],
        [212, 286],
        [244, 290],
        [166, 270],
        [198, 266],
        [228, 270],
      ].map(([x, y]) => (
        <ellipse key={`${x}-${y}`} cx={x} cy={y} rx="17" ry="11" className="fill-ink/70" />
      ))}
    </g>
  ),
  pouch: (
    <g>
      <path d="M140 250h120l14 110H126Z" className="fill-bronze/85" />
      <path d="M140 250c10-26 110-26 120 0" className="fill-none stroke-ink/60" strokeWidth="3" />
      {[0, 1, 2, 3].map((i) => (
        <path
          key={i}
          d={`M${150 + i * 28} 312l14-14 14 14-14 14Z`}
          className="fill-none stroke-gold"
          strokeWidth="1.2"
        />
      ))}
      <path d="M134 296h132M130 330h140" className="stroke-gold/70" strokeWidth="1" />
    </g>
  ),
};

export function StillLife({ kind }: { kind: ArtKind }) {
  return (
    <svg
      viewBox="0 0 400 500"
      preserveAspectRatio="xMidYMid slice"
      className="size-full"
      aria-hidden="true"
    >
      <Arch />
      <Plinth />
      {objects[kind]}
    </svg>
  );
}

/** The drawing for a product's category. */
export function ProductArt({ category }: { category: ProductCategory }) {
  return <StillLife kind={KIND[category]} />;
}
