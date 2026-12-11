import type { ReactNode } from "react";
import { PART_PIVOTS, type CamelPart } from "../parts.js";
import { useIds } from "./ids.js";

/** A named, animatable group that pivots around its joint. */
export function Part({ name, children }: { name: CamelPart; children: ReactNode }) {
  const id = useIds();
  const [x, y] = PART_PIVOTS[name];
  return (
    <g
      id={id(name)}
      data-part={name}
      data-pivot={`${x} ${y}`}
      style={{ transformBox: "view-box", transformOrigin: `${x}px ${y}px` }}
    >
      {children}
    </g>
  );
}
