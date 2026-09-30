import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { profiles, transactions, users, wallets } from "@/lib/db/schema";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatNaira } from "@/lib/wallet/money";
import { UserActions } from "@/components/admin/UserActions";

export default async function AdminUserDetailPage({ params }: { params: { id: string } }) {
  const user = await db.query.users.findFirst({ where: eq(users.id, params.id) });
  if (!user) notFound();

  const [profile, wallet, recentTxns] = await Promise.all([
    db.query.profiles.findFirst({ where: eq(profiles.userId, params.id) }),
    db.query.wallets.findFirst({ where: and(eq(wallets.ownerType, "USER"), eq(wallets.ownerId, params.id)) }),
    db.query.transactions.findMany({ where: eq(transactions.userId, params.id), limit: 10, orderBy: (t, { desc }) => desc(t.createdAt) }),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={`${profile?.firstName ?? ""} ${profile?.lastName ?? ""}`.trim() || "User"} backHref="/admin/users" />

      <GlassCard>
        <div className="flex items-center justify-between">
          <p className="text-[14px] font-medium">{user.email}</p>
          <StatusBadge status={user.status} />
        </div>
        <p className="mt-1 text-[13px] text-ink-faint">{user.phoneNumber}</p>
        {wallet && (
          <div className="mt-3 flex items-center justify-between border-t border-border pt-3 text-[14px]">
            <span>Wallet balance</span>
            <span className="flex items-center gap-2">
              {formatNaira(wallet.balanceKobo)}
              {wallet.isFrozen && <span className="text-danger">(frozen)</span>}
            </span>
          </div>
        )}
      </GlassCard>

      <UserActions userId={user.id} status={user.status} walletFrozen={wallet?.isFrozen ?? false} />

      <section>
        <h2 className="font-display mb-2 text-[14px] font-semibold">Recent transactions</h2>
        <div className="flex flex-col gap-2">
          {recentTxns.map((t) => (
            <GlassCard key={t.id} className="flex items-center justify-between py-3">
              <span className="text-[13px]">{t.service ?? t.type}</span>
              <span className="flex items-center gap-2 text-[13px]">
                {formatNaira(t.amountKobo)}
                <StatusBadge status={t.status} />
              </span>
            </GlassCard>
          ))}
        </div>
      </section>
    </div>
  );
}
