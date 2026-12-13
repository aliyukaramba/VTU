import { eq } from "drizzle-orm";
import { Tag } from "lucide-react";
import { db } from "@/lib/db";
import { pricingRules, serviceProducts } from "@/lib/db/schema";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { formatNaira } from "@/lib/wallet/money";
import { PricingForm } from "@/components/admin/PricingForm";
import { SyncPlansButton } from "@/components/admin/SyncPlansButton";
import { PlanStatusButton } from "@/components/admin/PlanStatusButton";
import { EmptyState, Pill } from "@/components/admin/ui";

export default async function AdminPricingPage() {
  const [products, activeRules] = await Promise.all([
    db.query.serviceProducts.findMany(),
    db.select().from(pricingRules).where(eq(pricingRules.isActive, true)),
  ]);
  const ruleByProduct = new Map(activeRules.map((r) => [r.serviceProductId, r]));
  const unpriced = products.filter((p) => !ruleByProduct.has(p.id)).length;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Pricing" backHref="/admin" action={<SyncPlansButton />} />

      {products.length === 0 ? (
        <EmptyState
          icon={Tag}
          title="No plans yet"
          hint="Run “Sync plans” to pull the provider's catalogue, then set a price for each plan. A plan can't be sold until it has one."
        />
      ) : (
        <>
          <p className="-mt-3 text-[13px] text-ink-muted">
            {products.length} plans{unpriced > 0 ? ` · ${unpriced} not priced yet` : " · all priced"}
          </p>
          <div className="grid gap-3 md:grid-cols-2">
            {products.map((p) => {
              const rule = ruleByProduct.get(p.id);
              const margin = rule ? rule.consumerPriceKobo - p.providerCostKobo : null;
              return (
                <GlassCard key={p.id}>
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-[14px] font-semibold">
                      {p.network ? `${p.network} ` : ""}
                      {p.name}
                    </p>
                    {rule ? (
                      p.status !== "ACTIVE" ? <Pill tone="warn">{p.status.toLowerCase()}</Pill> : <Pill tone="ok">Priced</Pill>
                    ) : (
                      <Pill tone="danger">Not priced</Pill>
                    )}
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2 text-[12px]">
                    <div>
                      <p className="text-ink-faint">Cost</p>
                      <p className="font-display text-[14px] font-semibold">{formatNaira(p.providerCostKobo)}</p>
                    </div>
                    <div>
                      <p className="text-ink-faint">Selling</p>
                      <p className="font-display text-[14px] font-semibold">{rule ? formatNaira(rule.consumerPriceKobo) : "—"}</p>
                    </div>
                    <div>
                      <p className="text-ink-faint">Margin</p>
                      <p
                        className={`font-display text-[14px] font-semibold ${
                          margin != null && margin < 0 ? "text-danger" : margin != null ? "text-emerald" : ""
                        }`}
                      >
                        {margin != null ? formatNaira(margin) : "—"}
                      </p>
                    </div>
                  </div>
                  <PricingForm serviceProductId={p.id} providerCostKobo={p.providerCostKobo} />
                  {rule && <PlanStatusButton serviceProductId={p.id} isActive={p.status === "ACTIVE"} />}
                </GlassCard>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
