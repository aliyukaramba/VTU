import Link from "next/link";
import { clsx } from "clsx";
import type { LucideIcon } from "lucide-react";
import { ChevronRight, Inbox } from "lucide-react";
import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";
import { GlassCard } from "@/components/ui/GlassCard";
import { IconTile, type TileTone } from "@/components/ui/IconTile";

/** Shared building blocks so every admin screen looks and behaves the same. */

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between">
      <h2 className="font-display text-[17px] font-bold tracking-tight">{children}</h2>
      {action}
    </div>
  );
}

export function StatTile({
  label,
  value,
  hint,
  icon,
  tone = "blue",
}: {
  label: string;
  value: string;
  hint?: string;
  icon: LucideIcon;
  tone?: TileTone;
}) {
  return (
    <GlassCard className="!p-4">
      <IconTile icon={icon} tone={tone} size="sm" />
      <p className="mt-3 text-[12px] text-ink-faint">{label}</p>
      <p className="font-display mt-0.5 truncate text-[20px] font-bold leading-tight tracking-tight">{value}</p>
      {hint && <p className="mt-0.5 truncate text-[11px] text-ink-muted">{hint}</p>}
    </GlassCard>
  );
}

export function EmptyState({ icon: Icon = Inbox, title, hint }: { icon?: LucideIcon; title: string; hint?: string }) {
  return (
    <GlassCard className="flex flex-col items-center gap-2 !py-10 text-center">
      <IconTile icon={Icon} tone="sky" />
      <p className="mt-1 text-[14px] font-semibold">{title}</p>
      {hint && <p className="max-w-xs text-[13px] text-ink-muted">{hint}</p>}
    </GlassCard>
  );
}

/** One card holding many rows, separated by hairlines. */
export function RowGroup({ children, className }: { children: ReactNode; className?: string }) {
  return <GlassCard className={clsx("divide-y divide-border overflow-hidden !p-0", className)}>{children}</GlassCard>;
}

export function LinkRow({
  href,
  title,
  subtitle,
  right,
  icon,
  tone,
}: {
  href: string;
  title: ReactNode;
  subtitle?: ReactNode;
  right?: ReactNode;
  icon?: LucideIcon;
  tone?: TileTone;
}) {
  return (
    <Link href={href} className="tap-scale flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-black/[0.03]">
      {icon && <IconTile icon={icon} tone={tone} size="sm" />}
      <div className="min-w-0 flex-1">
        <p className="truncate text-[14px] font-semibold">{title}</p>
        {subtitle && <p className="truncate text-[12px] text-ink-faint">{subtitle}</p>}
      </div>
      {right && <div className="flex shrink-0 flex-col items-end gap-1">{right}</div>}
      <ChevronRight size={16} className="shrink-0 text-ink-faint" />
    </Link>
  );
}

export function Row({ title, subtitle, right }: { title: ReactNode; subtitle?: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <div className="min-w-0 flex-1">
        <p className="truncate text-[14px] font-medium">{title}</p>
        {subtitle && <p className="truncate text-[12px] text-ink-faint">{subtitle}</p>}
      </div>
      {right && <div className="flex shrink-0 flex-col items-end gap-1 text-[13px]">{right}</div>}
    </div>
  );
}

/** Label / value pairs inside a detail card. */
export function DetailList({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="flex flex-col gap-2.5 text-[13px]">
      {items.map((i) => (
        <div key={i.label} className="flex items-start justify-between gap-4">
          <dt className="shrink-0 text-ink-muted">{i.label}</dt>
          <dd className="break-all text-right font-medium">{i.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Avatar({ name, className }: { name: string; className?: string }) {
  const initials =
    name
      .split(/[\s@.]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join("") || "?";
  return (
    <span
      aria-hidden="true"
      className={clsx(
        "inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#123f78] to-[#16bac6] text-[15px] font-bold text-white",
        className
      )}
    >
      {initials}
    </span>
  );
}

export function Pill({ tone, children }: { tone: "ok" | "warn" | "danger" | "muted"; children: ReactNode }) {
  const tones = {
    ok: "bg-emerald-soft text-emerald",
    warn: "bg-warn-soft text-warn",
    danger: "bg-danger-soft text-danger",
    muted: "bg-surface-strong text-ink-muted",
  };
  return <span className={clsx("rounded-pill px-2.5 py-1 text-[11px] font-semibold", tones[tone])}>{children}</span>;
}

export function SearchInput({ icon: Icon, ...props }: InputHTMLAttributes<HTMLInputElement> & { icon: LucideIcon }) {
  return (
    <label className="glass-card flex items-center gap-3 px-4 py-3 focus-within:ring-2 focus-within:ring-[#16bac6]">
      <Icon size={18} className="shrink-0 text-ink-faint" />
      <input {...props} className="w-full bg-transparent text-[15px] text-ink outline-none placeholder:text-ink-faint" />
    </label>
  );
}

const FIELD = "w-full rounded-tile border border-border-strong bg-surface-strong/60 px-3.5 py-2.5 text-[14px] text-ink outline-none placeholder:text-ink-faint focus:border-[#16bac6] focus:ring-2 focus:ring-[#16bac6]/30";

export function TextField({ label, hint, className, ...props }: InputHTMLAttributes<HTMLInputElement> & { label?: string; hint?: string }) {
  return (
    <label className="flex flex-col gap-1.5">
      {label && <span className="text-[12px] font-medium text-ink-muted">{label}</span>}
      <input {...props} className={clsx(FIELD, className)} />
      {hint && <span className="text-[11px] text-ink-faint">{hint}</span>}
    </label>
  );
}

export function SelectField({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select {...props} className={clsx(FIELD, "appearance-none pr-8", className)}>
      {children}
    </select>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={clsx("relative h-7 w-12 shrink-0 rounded-pill transition-colors", checked ? "bg-emerald" : "bg-border-strong")}
    >
      <span
        className={clsx(
          "absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all",
          checked ? "left-[22px]" : "left-0.5"
        )}
      />
    </button>
  );
}

export function ErrorText({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="rounded-tile bg-danger-soft px-3 py-2 text-[13px] text-danger">
      {children}
    </p>
  );
}

export function formatDateTime(d: Date | string) {
  return new Date(d).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Lagos" });
}
