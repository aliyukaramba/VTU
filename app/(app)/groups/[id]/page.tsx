import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { recipientGroupMembers, recipientGroups } from "@/lib/db/schema";
import { requirePageSession } from "@/lib/auth/require-page-session";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { AddMemberForm } from "@/components/groups/AddMemberForm";
import { CsvImportForm } from "@/components/groups/CsvImportForm";
import { RemoveMemberButton } from "@/components/groups/RemoveMemberButton";
import { DeleteGroupButton } from "@/components/groups/DeleteGroupButton";

export default async function GroupDetailPage(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const session = await requirePageSession();

  const group = await db.query.recipientGroups.findFirst({ where: eq(recipientGroups.id, params.id) });
  if (!group || group.userId !== session.user.id) notFound();

  const members = await db.select().from(recipientGroupMembers).where(eq(recipientGroupMembers.groupId, group.id));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={group.name} backHref="/groups" />

      <div className="flex gap-3">
        <Link href={`/giveaway?groupId=${group.id}`} className="flex-1">
          <Button fullWidth disabled={members.length === 0}>
            Use for Giveaway
          </Button>
        </Link>
        <a href={`/api/groups/${group.id}/export`} download>
          <Button variant="secondary">Export</Button>
        </a>
      </div>

      <div className="flex flex-col gap-2">
        {members.map((m) => (
          <GlassCard key={m.id} className="flex items-center justify-between py-3">
            <div>
              <p className="text-[14px] font-medium">{m.name || m.phoneNumber}</p>
              {m.name && <p className="text-[12px] text-ink-faint">{m.phoneNumber}</p>}
            </div>
            <RemoveMemberButton groupId={group.id} memberId={m.id} />
          </GlassCard>
        ))}
        {members.length === 0 && (
          <GlassCard className="text-center text-[14px] text-ink-muted">No recipients in this group yet.</GlassCard>
        )}
      </div>

      <AddMemberForm groupId={group.id} />
      <CsvImportForm groupId={group.id} />
      <DeleteGroupButton groupId={group.id} />
    </div>
  );
}
