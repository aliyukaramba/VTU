import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { notifications } from "@/lib/db/schema";
import { requirePageSession } from "@/lib/auth/require-page-session";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { MarkAllReadButton } from "@/components/notifications/MarkAllReadButton";

export default async function NotificationsPage() {
  const session = await requirePageSession();

  const rows = await db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, session.user.id))
    .orderBy(desc(notifications.createdAt))
    .limit(50);

  const hasUnread = rows.some((n) => !n.readAt);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Notifications" backHref="/more" action={hasUnread ? <MarkAllReadButton /> : undefined} />

      {rows.length === 0 ? (
        <GlassCard className="text-center text-[14px] text-ink-muted">You&apos;re all caught up.</GlassCard>
      ) : (
        <div className="flex flex-col gap-2">
          {rows.map((n) => (
            <GlassCard key={n.id} className={n.readAt ? "opacity-70" : "border-accent/40"}>
              <p className="text-[14px] font-medium">{n.title}</p>
              <p className="mt-1 text-[13px] text-ink-muted">{n.body}</p>
              <p className="mt-2 text-[11px] text-ink-faint">
                {new Date(n.createdAt).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" })}
              </p>
            </GlassCard>
          ))}
        </div>
      )}
    </div>
  );
}
