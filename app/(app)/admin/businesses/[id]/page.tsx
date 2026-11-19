import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import Link from "next/link";
import { BadgeCheck, ChevronRight, KeyRound, Snowflake } from "lucide-react";
import { db } from "@/lib/db";
import { apiClients, businessMembers, businesses, users, wallets } from "@/lib/db/schema";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { formatNaira } from "@/lib/wallet/money";
import { BusinessActions } from "@/components/admin/BusinessActions";
import { WalletAdjustForm } from "@/components/admin/WalletAdjustForm";
import { requirePageSession } from "@/lib/auth/require-page-session";
import { userHasPlatformPermission } from "@/lib/auth/rbac";
import { Avatar, Pill, Row, RowGroup, SectionTitle } from "@/components/admin/ui";

export default async function AdminBusinessDetailPage(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const session = await requirePageSession("/admin-login");
  const business = await db.query.businesses.findFirst({ where: eq(businesses.id, params.id) });
  if (!business) notFound();
  const canAdjust = await userHasPlatformPermission(session.user.id, "ADJUST_WALLETS");

  const [wallet, members, clients] = await Promise.all([
    db.query.wallets.findFirst({ where: and(eq(wallets.ownerType, "BUSINESS"), eq(wallets.ownerId, params.id)) }),
    db
      .select({ role: businessMembers.role, email: users.email, acceptedAt: businessMembers.acceptedAt })
      .from(businessMembers)
      .innerJoin(users, eq(users.id, businessMembers.userId))
      .where(eq(businessMembers.businessId, params.id)),
    db.query.apiClients.findMany({ where: eq(apiClients.businessId, params.id) }),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={business.name} backHref="/admin/businesses" />

      <GlassCard>
        <div className="flex items-center gap-4">
          <Avatar name={business.name} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-semibold">{business.name}</p>
            <p className="truncate text-[13px] text-ink-faint">{business.supportEmail ?? "No support email"}</p>
          </div>
          {business.isVerified ? (
            <span className="inline-flex items-center gap-1 rounded-pill bg-emerald-soft px-2.5 py-1 text-[11px] font-semibold text-emerald">
              <BadgeCheck size={13} /> Verified
            </span>
          ) : (
            <Pill tone="muted">Unverified</Pill>
          )}
        </div>
      </GlassCard>

      {wallet && (
        <div className="rounded-card bg-gradient-to-br from-[#123f78] to-[#16bac6] p-5 text-white shadow-float">
          <div className="flex items-center justify-between">
            <p className="text-[13px] text-white/80">Wallet balance</p>
            {wallet.isFrozen && (
              <span className="inline-flex items-center gap-1 rounded-pill bg-white/20 px-2.5 py-1 text-[11px] font-semibold">
                <Snowflake size={12} /> Frozen
              </span>
            )}
          </div>
          <p className="font-display mt-1 text-[30px] font-bold tracking-tight">{formatNaira(wallet.balanceKobo)}</p>
        </div>
      )}

      {wallet && canAdjust && (
        <WalletAdjustForm ownerType="BUSINESS" ownerId={business.id} balanceKobo={wallet.balanceKobo} isFrozen={wallet.isFrozen} />
      )}

      <section>
        <SectionTitle>Account actions</SectionTitle>
        <BusinessActions businessId={business.id} isVerified={business.isVerified} walletFrozen={wallet?.isFrozen ?? false} />
      </section>

      <section>
        <SectionTitle>Team ({members.length})</SectionTitle>
        {members.length === 0 ? (
          <p className="text-[13px] text-ink-muted">No team members.</p>
        ) : (
          <RowGroup>
            {members.map((m) => (
              <Row
                key={m.email}
                title={m.email}
                subtitle={m.role}
                right={!m.acceptedAt ? <Pill tone="warn">Invite pending</Pill> : undefined}
              />
            ))}
          </RowGroup>
        )}
      </section>

      <section>
        <SectionTitle>API clients ({clients.length})</SectionTitle>
        {clients.length === 0 ? (
          <p className="text-[13px] text-ink-muted">No API clients.</p>
        ) : (
          <RowGroup>
            {clients.map((c) => (
              <Link
                key={c.id}
                href={`/admin/api-clients/${c.id}`}
                className="tap-scale flex items-center gap-3 px-4 py-3 transition-colors hover:bg-black/[0.03]"
              >
                <KeyRound size={16} className="shrink-0 text-ink-faint" />
                <span className="min-w-0 flex-1 truncate text-[14px] font-medium">{c.name}</span>
                <Pill tone={c.isActive ? "ok" : "danger"}>{c.isActive ? "Active" : "Suspended"}</Pill>
                <ChevronRight size={16} className="shrink-0 text-ink-faint" />
              </Link>
            ))}
          </RowGroup>
        )}
      </section>
    </div>
  );
}
