import { desc, isNull } from "drizzle-orm";
import { ShieldCheck } from "lucide-react";
import { db } from "@/lib/db";
import { riskEvents } from "@/lib/db/schema";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import Link from "next/link";
import { ResolveRiskEventButton } from "@/components/admin/ResolveRiskEventButton";
import { EmptyState, formatDateTime } from "@/components/admin/ui";

export default async function AdminRiskPage() {
  const events = await db.select().from(riskEvents).where(isNull(riskEvents.resolvedAt)).orderBy(desc(riskEvents.createdAt)).limit(100);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Risk events" backHref="/admin" />

      {events.length === 0 ? (
        <EmptyState icon={ShieldCheck} title="All clear" hint="There are no unresolved risk events." />
      ) : (
        <div className="flex flex-col gap-3">
          <p className="-mt-3 text-[13px] text-ink-muted">{events.length} unresolved</p>
          {events.map((e) => {
            const hot = e.severity === "HIGH" || e.severity === "CRITICAL";
            return (
              <GlassCard key={e.id} className={hot ? "border-danger/30" : ""}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[14px] font-semibold">{e.eventType}</p>
                    <p className="mt-0.5 truncate text-[12px] text-ink-faint">
                      {e.userId ?? e.apiClientId ?? "System"} · {formatDateTime(e.createdAt)}
                    </p>
                  </div>
                  <StatusBadge status={e.severity} />
                </div>
                {typeof e.details?.transactionId === "string" && (
                  <Link href={`/admin/transactions/${e.details.transactionId}`} className="mt-2 inline-block text-[13px] font-medium text-accent">
                    View the transaction
                  </Link>
                )}
                <div className="mt-3 border-t border-border pt-3">
                  <ResolveRiskEventButton riskEventId={e.id} />
                </div>
              </GlassCard>
            );
          })}
        </div>
      )}
    </div>
  );
}
