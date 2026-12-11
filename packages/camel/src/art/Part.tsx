import type { MotionValue } from "motion/react";
import { createContext, useContext, useEffect, useRef, type ReactNode } from "react";
import { PART_PIVOTS, type CamelPart } from "../parts.js";
import { useIds } from "./ids.js";

/** Per-part SVG transform strings, supplied by an animation engine. */
export type PartTransforms = Readonly<Record<CamelPart, MotionValue<string>>>;

export const PartMotion = createContext<PartTransforms | null>(null);

/**
 * A named, animatable group that pivots around its joint. Inside an engine it follows its
 * motion value, writing the SVG transform attribute directly (no React render per frame).
 */
export function Part({ name, children }: { name: CamelPart; children: ReactNode }) {
  const id = useIds();
  const value = useContext(PartMotion)?.[name];
  const ref = useRef<SVGGElement>(null);
  const [x, y] = PART_PIVOTS[name];

  useEffect(() => {
    if (!value) return;
    const apply = (transform: string) => {
      const el = ref.current;
      if (!el) return;
      if (transform) el.setAttribute("transform", transform);
      else el.removeAttribute("transform");
    };
    apply(value.get());
    return value.on("change", apply);
  }, [value]);

  return (
    <g
      ref={ref}
      id={id(name)}
      data-part={name}
      data-pivot={`${x} ${y}`}
      style={{ transformBox: "view-box", transformOrigin: `${x}px ${y}px` }}
    >
      {children}
    </g>
  );
}
