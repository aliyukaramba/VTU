import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { businessMembers, businesses } from "@/lib/db/schema";
import { requirePageSession } from "@/lib/auth/require-page-session";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { CreateBusinessForm } from "@/components/business/CreateBusinessForm";
import Link from "next/link";
import { AcceptInviteButton } from "@/components/business/AcceptInviteButton";

export default async function BusinessPage() {
  const session = await requirePageSession();

  const memberships = await db.query.businessMembers.findMany({ where: eq(businessMembers.userId, session.user.id) });
  const accepted = memberships.filter((m) => m.acceptedAt);
  const pending = memberships.filter((m) => !m.acceptedAt);

  const list =
    accepted.length > 0
      ? await db.query.businesses.findMany({ where: (b, { inArray }) => inArray(b.id, accepted.map((m) => m.businessId)) })
      : [];
  const pendingBusinesses =
    pending.length > 0
      ? await db.query.businesses.findMany({ where: (b, { inArray }) => inArray(b.id, pending.map((m) => m.businessId)) })
      : [];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Business mode" backHref="/more" />

      {pendingBusinesses.length > 0 && (
        <div className="flex flex-col gap-2">
          <h2 className="font-display text-[15px] font-semibold">Pending invitations</h2>
          {pendingBusinesses.map((b) => (
            <div key={b.id} className="glass-card flex items-center justify-between border-accent/40 px-4 py-3.5">
              <span className="text-[14px] font-medium">{b.name}</span>
              <AcceptInviteButton businessId={b.id} />
            </div>
          ))}
        </div>
      )}

      {list.length > 0 && (
        <div className="flex flex-col gap-2">
          {list.map((b) => (
            <Link key={b.id} href={`/business/${b.id}`} className="tap-scale glass-card flex items-center justify-between px-4 py-3.5">
              <span className="text-[14px] font-medium">{b.name}</span>
              <span className="text-ink-faint">→</span>
            </Link>
          ))}
        </div>
      )}

      {list.length === 0 && (
        <GlassCard className="text-center text-[14px] text-ink-muted">
          Create a business account to access the API platform, invite a team, and get business pricing.
        </GlassCard>
      )}

      <CreateBusinessForm />
    </div>
  );
}
