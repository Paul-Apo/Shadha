import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cx } from "../cx.js";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost";
  /** "kiosk" is an 80 px touch target; "compact" (48 px) is for the phone and the admin. */
  size?: "kiosk" | "compact";
  icon?: ReactNode;
}

const variants = {
  primary: "bg-bronze text-on-bronze hover:bg-bronze-ink active:bg-bronze-ink",
  secondary: "hairline border-bronze text-bronze-ink hover:bg-surface active:bg-sunken",
  ghost: "text-bronze-ink hover:text-ink",
} as const;

const sizes = { kiosk: "min-h-10 px-6", compact: "min-h-6 px-3" } as const;

/** A button in tracked small capitals: bronze fill, bronze hairline, or bare text with a drawn underline. */
export function Button({
  variant = "primary",
  size = "kiosk",
  icon,
  className,
  children,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cx(
        "group relative inline-flex items-center justify-center gap-2 rounded-soft type-label",
        "cursor-pointer select-none transition motion-calm active:scale-[0.98]",
        "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-bronze",
        "disabled:pointer-events-none disabled:opacity-40",
        variants[variant],
        sizes[size],
        variant === "ghost" && "px-1",
        className,
      )}
      {...props}
    >
      {icon && <span className="inline-flex shrink-0 rtl:-scale-x-100">{icon}</span>}
      <span>{children}</span>
      {variant === "ghost" && (
        <span
          aria-hidden="true"
          className="absolute inset-x-1 bottom-1 h-px origin-center scale-x-0 bg-bronze transition motion-slow group-hover:scale-x-100 group-focus-visible:scale-x-100"
        />
      )}
    </button>
  );
}
