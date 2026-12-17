import { and, eq } from "drizzle-orm";
import { describeService } from "@/lib/transactions/describe";
import { notFound } from "next/navigation";
import { Snowflake } from "lucide-react";
import { db } from "@/lib/db";
import { profiles, transactions, users, wallets } from "@/lib/db/schema";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatNaira } from "@/lib/wallet/money";
import { UserActions } from "@/components/admin/UserActions";
import { WalletAdjustForm } from "@/components/admin/WalletAdjustForm";
import { requirePageSession } from "@/lib/auth/require-page-session";
import { userHasPlatformPermission } from "@/lib/auth/rbac";
import { Avatar, LinkRow, RowGroup, SectionTitle, formatDateTime } from "@/components/admin/ui";

export default async function AdminUserDetailPage(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const session = await requirePageSession("/admin-login");
  const user = await db.query.users.findFirst({ where: eq(users.id, params.id) });
  if (!user) notFound();
  const canAdjust = await userHasPlatformPermission(session.user.id, "ADJUST_WALLETS");

  const [profile, wallet, recentTxns] = await Promise.all([
    db.query.profiles.findFirst({ where: eq(profiles.userId, params.id) }),
    db.query.wallets.findFirst({ where: and(eq(wallets.ownerType, "USER"), eq(wallets.ownerId, params.id)) }),
    db.query.transactions.findMany({ where: eq(transactions.userId, params.id), limit: 10, orderBy: (t, { desc }) => desc(t.createdAt) }),
  ]);

  const fullName = `${profile?.firstName ?? ""} ${profile?.lastName ?? ""}`.trim();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={fullName || "User"} backHref="/admin/users" />

      <GlassCard>
        <div className="flex items-center gap-4">
          <Avatar name={fullName || user.email} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-semibold">{fullName || user.email}</p>
            {fullName && <p className="truncate text-[13px] text-ink-muted">{user.email}</p>}
            <p className="text-[12px] text-ink-faint">{user.phoneNumber ?? "No phone number"}</p>
          </div>
          <StatusBadge status={user.status} />
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-border pt-4 text-[12px]">
          <div>
            <p className="text-ink-faint">Joined</p>
            <p className="mt-0.5 text-[13px] font-medium">{formatDateTime(user.createdAt)}</p>
          </div>
          <div>
            <p className="text-ink-faint">Last login</p>
            <p className="mt-0.5 text-[13px] font-medium">{user.lastLoginAt ? formatDateTime(user.lastLoginAt) : "Never"}</p>
          </div>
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

      {wallet && canAdjust && user.id !== session.user.id && (
        <WalletAdjustForm ownerType="USER" ownerId={user.id} balanceKobo={wallet.balanceKobo} isFrozen={wallet.isFrozen} />
      )}

      <section>
        <SectionTitle>Account actions</SectionTitle>
        <UserActions userId={user.id} status={user.status} walletFrozen={wallet?.isFrozen ?? false} />
      </section>

      <section>
        <SectionTitle>Recent transactions</SectionTitle>
        {recentTxns.length === 0 ? (
          <p className="text-[13px] text-ink-muted">No transactions yet.</p>
        ) : (
          <RowGroup>
            {recentTxns.map((t) => (
              <LinkRow
                key={t.id}
                href={`/admin/transactions/${t.id}`}
                title={describeService(t.type, t.service)}
                subtitle={formatDateTime(t.createdAt)}
                right={
                  <>
                    <span className="font-display text-[14px] font-semibold">{formatNaira(t.amountKobo)}</span>
                    <StatusBadge status={t.status} />
                  </>
                }
              />
            ))}
          </RowGroup>
        )}
      </section>
    </div>
  );
}
