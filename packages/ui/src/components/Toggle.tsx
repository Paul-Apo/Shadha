import { cx } from "../cx.js";

export interface ToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  size?: "kiosk" | "compact";
  className?: string;
}

/** An on/off switch: a hairline track with a bronze bead that slides to the end side when on. */
export function Toggle({ checked, onChange, label, size = "compact", className }: ToggleProps) {
  const kiosk = size === "kiosk";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={cx(
        "inline-flex cursor-pointer items-center gap-2 text-ink",
        "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-bronze",
        kiosk ? "type-body" : "type-caption",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cx(
          "relative inline-flex shrink-0 items-center rounded-round hairline transition motion-calm",
          kiosk ? "h-5 w-9" : "h-3 w-5.5",
          checked ? "border-bronze bg-bronze" : "border-ink-muted bg-surface",
        )}
      >
        <span
          className={cx(
            "absolute start-0.5 rounded-round transition motion-calm",
            kiosk ? "size-4" : "size-2",
            checked
              ? cx(
                  "bg-on-bronze",
                  kiosk
                    ? "translate-x-4 rtl:-translate-x-4"
                    : "translate-x-2.5 rtl:-translate-x-2.5",
                )
              : "bg-ink-muted",
          )}
        />
      </span>
      <span>{label}</span>
    </button>
  );
}
