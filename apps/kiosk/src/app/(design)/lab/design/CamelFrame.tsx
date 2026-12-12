import { cx } from "@shada/ui";

/**
 * Where the camel will stand. An arch drawn in hairlines, with a slow drift so the screen
 * never looks frozen. The camel itself is not part of this review.
 */
export function CamelFrame({ label, className }: { label: string; className?: string }) {
  return (
    <div className={cx("relative flex items-end justify-center", className)}>
      <div className="absolute inset-x-6 bottom-0 top-4 rounded-t-round bg-surface/60" />
      <div className="absolute inset-x-8 bottom-0 top-6 rounded-t-round hairline border-gold/70" />
      <div className="relative mb-12 flex flex-col items-center gap-2 animate-drift">
        <span className="px-4 text-center type-label text-ink-muted">{label}</span>
        <span className="h-px w-12 bg-gold" />
      </div>
    </div>
  );
}
