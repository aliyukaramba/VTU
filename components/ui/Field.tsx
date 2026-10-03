import { clsx } from "clsx";
import type { InputHTMLAttributes, ReactNode } from "react";

/** Labelled input in the customer app's look. Always pair every input with a visible label. */
export function Field({
  label,
  hint,
  className,
  id,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: ReactNode }) {
  const inputId = id ?? `field-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="text-[13px] text-ink-muted">
        {label}
      </label>
      <input
        id={inputId}
        {...props}
        className={clsx(
          "w-full rounded-tile border border-border-strong bg-surface-strong/60 px-3.5 py-3 text-[15px] text-ink outline-none",
          "placeholder:text-ink-faint focus:border-[#16bac6] focus:ring-2 focus:ring-[#16bac6]/30 disabled:opacity-60",
          className
        )}
      />
      {hint && <p className="text-[12px] text-ink-faint">{hint}</p>}
    </div>
  );
}

/** One calm line for a result: error (red, announced to screen readers) or success (green). */
export function FormNotice({ kind, children }: { kind: "error" | "success" | "info"; children: ReactNode }) {
  const tone =
    kind === "error" ? "bg-danger-soft text-danger" : kind === "success" ? "bg-emerald-soft text-emerald" : "bg-surface-strong text-ink-muted";
  return (
    <p role={kind === "error" ? "alert" : "status"} className={clsx("rounded-tile px-3.5 py-2.5 text-[13px] leading-snug", tone)}>
      {children}
    </p>
  );
}
