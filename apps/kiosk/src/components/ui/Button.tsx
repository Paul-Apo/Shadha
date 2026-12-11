import type { ButtonHTMLAttributes } from "react";
import { cx } from "./cx";

type Variant = "primary" | "secondary" | "quiet";

const variants: Record<Variant, string> = {
  primary: "bg-sadu-red text-aged-paper shadow-[0_3px_0_var(--ink)] active:shadow-none",
  secondary: "border-2 border-ink bg-aged-paper text-ink",
  quiet: "text-ink underline decoration-desert-ochre decoration-2 underline-offset-8",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
}

/** A touch button: never smaller than 64 × 64 px. */
export function Button({ variant = "primary", className, type = "button", ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={cx(
        "inline-flex min-h-touch min-w-touch items-center justify-center gap-3 rounded-sm px-8 py-3 text-lead font-bold",
        "transition duration-100 active:translate-y-0.5 active:scale-[0.97] active:brightness-90 disabled:pointer-events-none disabled:opacity-50",
        "focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-desert-ochre",
        variants[variant],
        className,
      )}
      {...props}
    />
  );
}
