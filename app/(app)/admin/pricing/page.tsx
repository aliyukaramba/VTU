import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { pricingRules, serviceProducts } from "@/lib/db/schema";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { formatNaira } from "@/lib/wallet/money";
import { PricingForm } from "@/components/admin/PricingForm";
import { SyncPlansButton } from "@/components/admin/SyncPlansButton";

export default async function AdminPricingPage() {
  const [products, activeRules] = await Promise.all([
    db.query.serviceProducts.findMany(),
    db.select().from(pricingRules).where(eq(pricingRules.isActive, true)),
  ]);
  const ruleByProduct = new Map(activeRules.map((r) => [r.serviceProductId, r]));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Pricing" backHref="/admin" action={<SyncPlansButton />} />

      {products.length === 0 && (
        <GlassCard className="text-center text-[14px] text-ink-muted">
          No plans yet. Run &ldquo;Sync plans&rdquo; to pull the provider&apos;s catalogue, then set a price for each plan
          — a plan can&apos;t be sold until it has one.
        </GlassCard>
      )}

      <div className="flex flex-col gap-2">
        {products.map((p) => {
          const rule = ruleByProduct.get(p.id);
          return (
            <GlassCard key={p.id}>
              <div className="flex items-center justify-between">
                <span className="text-[14px] font-medium">
                  {p.network ? `${p.network} ` : ""}
                  {p.name}
                </span>
                <span className="text-[12px] text-ink-faint">cost {formatNaira(p.providerCostKobo)}</span>
              </div>
              <p className="mt-1 text-[12px] text-ink-faint">
                {p.status !== "ACTIVE" && <span className="text-gold">{p.status.toLowerCase()} · </span>}
                {rule ? `selling at ${formatNaira(rule.consumerPriceKobo)}` : "not yet priced — can't be sold"}
              </p>
              <PricingForm serviceProductId={p.id} providerCostKobo={p.providerCostKobo} />
            </GlassCard>
          );
        })}
      </div>
    </div>
  );
}
