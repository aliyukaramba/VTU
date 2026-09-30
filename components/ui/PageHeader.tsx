import Link from "next/link";
import { ChevronLeft } from "lucide-react";

export function PageHeader({ title, backHref, action }: { title: string; backHref?: string; action?: React.ReactNode }) {
  return (
    <header className="mb-6 flex items-center justify-between">
      <div className="flex items-center gap-2">
        {backHref && (
          <Link href={backHref} className="tap-scale -ml-2 rounded-pill p-2 text-ink-muted hover:text-ink">
            <ChevronLeft size={22} />
          </Link>
        )}
        <h1 className="font-display text-[22px] font-semibold text-ink">{title}</h1>
      </div>
      {action}
    </header>
  );
}
