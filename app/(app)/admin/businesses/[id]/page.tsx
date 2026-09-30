import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { apiClients, businessMembers, businesses, users, wallets } from "@/lib/db/schema";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { formatNaira } from "@/lib/wallet/money";
import { BusinessActions } from "@/components/admin/BusinessActions";

export default async function AdminBusinessDetailPage({ params }: { params: { id: string } }) {
  const business = await db.query.businesses.findFirst({ where: eq(businesses.id, params.id) });
  if (!business) notFound();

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
        <div className="flex items-center justify-between">
          <p className="text-[14px] font-medium">{business.name}</p>
          {business.isVerified && <span className="text-[11px] text-emerald">Verified</span>}
        </div>
        <p className="mt-1 text-[13px] text-ink-faint">{business.supportEmail ?? "No support email"}</p>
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

      <BusinessActions businessId={business.id} isVerified={business.isVerified} walletFrozen={wallet?.isFrozen ?? false} />

      <section>
        <h2 className="font-display mb-2 text-[14px] font-semibold">Team ({members.length})</h2>
        <div className="flex flex-col gap-2">
          {members.map((m) => (
            <GlassCard key={m.email} className="flex items-center justify-between py-3 text-[13px]">
              <span>{m.email}</span>
              <span className="text-ink-faint">{m.role}{!m.acceptedAt && " · pending"}</span>
            </GlassCard>
          ))}
        </div>
      </section>

      <section>
        <h2 className="font-display mb-2 text-[14px] font-semibold">API clients ({clients.length})</h2>
        <div className="flex flex-col gap-2">
          {clients.map((c) => (
            <GlassCard key={c.id} className="flex items-center justify-between py-3 text-[13px]">
              <span>{c.name}</span>
              <span className={c.isActive ? "text-emerald" : "text-danger"}>{c.isActive ? "Active" : "Inactive"}</span>
            </GlassCard>
          ))}
        </div>
      </section>
    </div>
  );
}
