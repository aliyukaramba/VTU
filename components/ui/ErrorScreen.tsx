import Link from "next/link";
import type { ReactNode } from "react";
import { Compass, TriangleAlert } from "lucide-react";

/** Full-width calm message used by the error and not-found pages. */
export function ErrorScreen({
  kind = "error",
  title,
  children,
  actions,
  reference,
}: {
  kind?: "error" | "missing";
  title: string;
  children: ReactNode;
  actions?: ReactNode;
  reference?: string;
}) {
  const Icon = kind === "missing" ? Compass : TriangleAlert;
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-[420px] flex-col items-center justify-center px-6 py-10 text-center">
      <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-warn-soft text-warn">
        <Icon size={26} />
      </span>
      <h1 className="font-display mt-5 text-[22px] font-bold tracking-tight">{title}</h1>
      <p className="mt-2 text-[14px] leading-relaxed text-ink-muted">{children}</p>
      <div className="mt-6 flex w-full flex-col gap-2">{actions}</div>
      {reference && <p className="mt-5 text-[11px] text-ink-faint">Reference: {reference}</p>}
    </div>
  );
}

export function ErrorLink({ href, children, primary }: { href: string; children: ReactNode; primary?: boolean }) {
  return (
    <Link
      href={href}
      className={
        primary
          ? "tap-scale inline-flex items-center justify-center rounded-pill bg-accent px-5 py-3.5 text-[15px] font-semibold text-white"
          : "tap-scale inline-flex items-center justify-center rounded-pill border border-border-strong bg-surface-strong px-5 py-3.5 text-[15px] text-ink"
      }
    >
      {children}
    </Link>
  );
}
