import { ShieldCheck } from "lucide-react";
import { IconTile } from "@/components/ui/IconTile";

/** Shared frame for /admin-login and /admin-signup so they read as a separate, staff-only area. */
export function AdminAuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto flex min-h-screen max-w-[420px] flex-col justify-center px-6 py-10">
      <IconTile icon={ShieldCheck} tone="violet" size="lg" />
      <p className="font-display mt-5 text-[28px] font-bold tracking-tight">{title}</p>
      <p className="mt-1 text-[14px] text-ink-muted">{subtitle}</p>
      {children}
    </div>
  );
}
