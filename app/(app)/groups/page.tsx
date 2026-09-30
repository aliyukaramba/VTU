import { eq, sql } from "drizzle-orm";
import Link from "next/link";
import { db } from "@/lib/db";
import { recipientGroupMembers, recipientGroups } from "@/lib/db/schema";
import { requirePageSession } from "@/lib/auth/require-page-session";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { CreateGroupForm } from "@/components/groups/CreateGroupForm";

export default async function GroupsPage() {
  const session = await requirePageSession();

  const groups = await db
    .select({
      id: recipientGroups.id,
      name: recipientGroups.name,
      memberCount: sql<number>`count(${recipientGroupMembers.id})::int`,
    })
    .from(recipientGroups)
    .leftJoin(recipientGroupMembers, eq(recipientGroupMembers.groupId, recipientGroups.id))
    .where(eq(recipientGroups.userId, session.user.id))
    .groupBy(recipientGroups.id);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Saved groups" backHref="/giveaway" />

      {groups.length === 0 ? (
        <GlassCard className="text-center text-[14px] text-ink-muted">
          No saved groups yet — create one to reuse the same recipients across Giveaways.
        </GlassCard>
      ) : (
        <div className="flex flex-col gap-2">
          {groups.map((g) => (
            <Link key={g.id} href={`/groups/${g.id}`} className="tap-scale glass-card flex items-center justify-between px-4 py-3.5">
              <span className="text-[14px] font-medium">{g.name}</span>
              <span className="text-[12px] text-ink-faint">{g.memberCount} recipients</span>
            </Link>
          ))}
        </div>
      )}

      <CreateGroupForm />
    </div>
  );
}
