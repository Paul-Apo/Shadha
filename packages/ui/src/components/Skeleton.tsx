import { cx } from "../cx.js";

export interface SkeletonProps {
  shape?: "line" | "block" | "card";
  className?: string;
}

const bar = "rounded-soft bg-sunken animate-shimmer";

/** A soft placeholder while content loads: sand blocks that breathe slowly. */
export function Skeleton({ shape = "line", className }: SkeletonProps) {
  if (shape === "card") {
    return (
      <div aria-hidden="true" className={cx("flex flex-col gap-2", className)}>
        <div className={cx(bar, "aspect-[4/5] w-full")} />
        <div className={cx(bar, "h-2 w-1/3")} />
        <div className={cx(bar, "h-3 w-3/4")} />
        <div className={cx(bar, "h-2 w-1/2")} />
      </div>
    );
  }
  return (
    <div
      aria-hidden="true"
      className={cx(bar, shape === "line" ? "h-2.5 w-full" : "h-20 w-full", className)}
    />
  );
}
