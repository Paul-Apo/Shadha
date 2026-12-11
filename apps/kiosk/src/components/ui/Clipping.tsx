import type { HTMLAttributes } from "react";
import { cx } from "./cx";

export interface ClippingProps extends HTMLAttributes<HTMLElement> {
  /** A slight angle, as if pinned to the board by hand. */
  tilt?: "left" | "right" | "none";
}

const tilts = { left: "-rotate-[0.6deg]", right: "rotate-[0.6deg]", none: "" } as const;

/** A card styled like a cutting from the newspaper: aged paper, a thin inner rule, a soft shadow. */
export function Clipping({ tilt = "none", className, children, ...props }: ClippingProps) {
  return (
    <article
      className={cx(
        "relative bg-aged-paper p-8 text-ink",
        "shadow-[0_2px_0_rgb(35_31_26/0.08),0_12px_24px_-12px_rgb(35_31_26/0.45)]",
        "outline outline-1 -outline-offset-[10px] outline-faded-ink/40",
        tilts[tilt],
        className,
      )}
      {...props}
    >
      {children}
    </article>
  );
}
