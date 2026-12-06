import Link from "next/link";
import { ChevronLeft } from "lucide-react";

export function PageHeader({ title, backHref, action }: { title: string; backHref?: string; action?: React.ReactNode }) {
  return (
    <header className="mb-6 flex items-center justify-between">
      <div className="flex items-center gap-2">
        {backHref && (
          <Link href={backHref} aria-label="Go back" className="tap-scale flex h-10 w-10 items-center justify-center rounded-full bg-surface text-accent shadow-card">
            <ChevronLeft size={22} />
          </Link>
        )}
        <h1 className="font-display text-[26px] font-bold tracking-tight text-ink">{title}</h1>
      </div>
      {action}
    </header>
  );
}
