import { desc, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { riskEvents } from "@/lib/db/schema";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ResolveRiskEventButton } from "@/components/admin/ResolveRiskEventButton";

export default async function AdminRiskPage() {
  const events = await db.select().from(riskEvents).where(isNull(riskEvents.resolvedAt)).orderBy(desc(riskEvents.createdAt)).limit(100);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Risk events" backHref="/admin" />

      {events.length === 0 ? (
        <GlassCard className="text-center text-[14px] text-ink-muted">No unresolved risk events.</GlassCard>
      ) : (
        <div className="flex flex-col gap-2">
          {events.map((e) => (
            <GlassCard key={e.id}>
              <div className="flex items-center justify-between">
                <p className="text-[13px] font-medium">{e.eventType}</p>
                <StatusBadge status={e.severity} />
              </div>
              <p className="mt-1 text-[11px] text-ink-faint">
                {e.userId ?? e.apiClientId} · {new Date(e.createdAt).toLocaleString("en-NG")}
              </p>
              <ResolveRiskEventButton riskEventId={e.id} />
            </GlassCard>
          ))}
        </div>
      )}
    </div>
  );
}
