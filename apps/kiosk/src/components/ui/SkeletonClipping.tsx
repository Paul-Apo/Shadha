import { Clipping } from "./Clipping";
import { cx } from "./cx";

/** A blank clipping shown while content loads: grey "ink" bars where the text will be. */
export function SkeletonClipping({ className }: { className?: string }) {
  return (
    <Clipping aria-hidden="true" className={cx("flex flex-col gap-5", className)}>
      <div className="aspect-[4/3] w-full animate-shimmer bg-dune-sand/50" />
      <div className="h-10 w-3/4 animate-shimmer bg-faded-ink/20" />
      <div className="h-7 w-1/3 animate-shimmer bg-desert-ochre/30" />
      <div className="h-7 w-full animate-shimmer bg-faded-ink/15" />
    </Clipping>
  );
}
