import { clsx } from "clsx";
import type { ButtonHTMLAttributes } from "react";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  fullWidth?: boolean;
}

const VARIANT_CLASSES: Record<NonNullable<ButtonProps["variant"]>, string> = {
  primary: "bg-accent text-white font-semibold hover:brightness-95",
  secondary: "bg-surface-strong text-ink border border-border-strong hover:bg-black/5",
  ghost: "bg-transparent text-ink-muted hover:text-ink",
  danger: "bg-danger-soft text-danger border border-danger/30 hover:bg-danger/20",
};

export function Button({ variant = "primary", fullWidth, className, children, disabled, ...props }: ButtonProps) {
  return (
    <button
      className={clsx(
        "tap-scale inline-flex items-center justify-center gap-2 rounded-pill px-5 py-3.5 text-[15px] transition-colors",
        "disabled:opacity-40 disabled:pointer-events-none",
        VARIANT_CLASSES[variant],
        fullWidth && "w-full",
        className
      )}
      disabled={disabled}
      {...props}
    >
      {children}
    </button>
  );
}
