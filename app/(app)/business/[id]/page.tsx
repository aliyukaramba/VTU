import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { apiClients, businessMembers, businesses, wallets } from "@/lib/db/schema";
import { requirePageSession } from "@/lib/auth/require-page-session";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { formatNaira } from "@/lib/wallet/money";
import { ApiClientManager } from "@/components/business/ApiClientManager";
import { TeamManager } from "@/components/business/TeamManager";
import { userHasBusinessPermission } from "@/lib/auth/rbac";

export default async function BusinessDashboardPage(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const session = await requirePageSession();

  const membership = await db.query.businessMembers.findFirst({
    where: and(eq(businessMembers.businessId, params.id), eq(businessMembers.userId, session.user.id)),
  });
  const business = await db.query.businesses.findFirst({ where: eq(businesses.id, params.id) });
  if (!membership || !membership.acceptedAt || !business) notFound();

  const [canManageTeam, canViewWallet, canManageApi] = await Promise.all([
    userHasBusinessPermission(session.user.id, params.id, "MANAGE_TEAM"),
    userHasBusinessPermission(session.user.id, params.id, "VIEW_WALLET"),
    userHasBusinessPermission(session.user.id, params.id, "MANAGE_API"),
  ]);

  const [wallet, clients] = await Promise.all([
    db.query.wallets.findFirst({ where: and(eq(wallets.ownerType, "BUSINESS"), eq(wallets.ownerId, params.id)) }),
    db.query.apiClients.findMany({ where: eq(apiClients.businessId, params.id) }),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={business.name} backHref="/business" />

      {canViewWallet && (
        <GlassCard>
          <p className="text-[13px] text-ink-muted">Business wallet balance</p>
          <p className="font-display mt-1 text-[28px] font-semibold">{formatNaira(wallet?.balanceKobo ?? 0)}</p>
        </GlassCard>
      )}

      {canManageApi && (
        <section>
          <h2 className="font-display mb-3 text-[16px] font-semibold">API clients</h2>
          <ApiClientManager
            businessId={params.id}
            initialClients={clients.map((c) => ({ id: c.id, name: c.name, isActive: c.isActive }))}
          />
        </section>
      )}

      {canManageTeam && (
        <section>
          <h2 className="font-display mb-3 text-[16px] font-semibold">Team</h2>
          <TeamManager businessId={params.id} />
        </section>
      )}

      <p className="text-[12px] text-ink-faint">
        Base URL for API requests: <code>/api/v1</code>. See the Developer API page for authentication and endpoint docs.
      </p>
    </div>
  );
}
