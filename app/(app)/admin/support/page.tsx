import Link from "next/link";
import { desc } from "drizzle-orm";
import { db } from "@/lib/db";
import { supportTickets } from "@/lib/db/schema";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { StatusBadge } from "@/components/ui/StatusBadge";

export default async function AdminSupportPage() {
  const tickets = await db.select().from(supportTickets).orderBy(desc(supportTickets.createdAt)).limit(100);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Support tickets" backHref="/admin" />

      {tickets.length === 0 ? (
        <GlassCard className="text-center text-[14px] text-ink-muted">No tickets.</GlassCard>
      ) : (
        <div className="flex flex-col gap-2">
          {tickets.map((t) => (
            <Link key={t.id} href={`/admin/support/${t.id}`} className="tap-scale glass-card flex items-center justify-between px-4 py-3.5">
              <div>
                <p className="text-[14px] font-medium">{t.subject}</p>
                <p className="text-[12px] text-ink-faint">{t.userId}</p>
              </div>
              <StatusBadge status={t.status} />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
