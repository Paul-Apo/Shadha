import { cx } from "./cx";

/** A newspaper double column rule, across (default) or down. */
export function Rule({
  orientation = "horizontal",
  className,
}: {
  orientation?: "horizontal" | "vertical";
  className?: string;
}) {
  return (
    <div
      role="separator"
      aria-orientation={orientation}
      className={cx(
        "border-double border-ink",
        orientation === "horizontal" ? "w-full border-t-[5px]" : "self-stretch border-s-[5px]",
        className,
      )}
    />
  );
}
