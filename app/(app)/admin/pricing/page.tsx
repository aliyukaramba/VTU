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
import { PlanBrowser, type BrowserItem } from "@/components/admin/PlanBrowser";
import { CableBrowser } from "@/components/admin/CableBrowser";
import { EmptyState, Pill } from "@/components/admin/ui";
import { PricingServiceTabs } from "@/components/admin/PricingServiceTabs";
import { requirePagePermission } from "@/lib/auth/page-permission";
import { groupOf, planKind } from "@/lib/data/plan-groups";

type Product = typeof serviceProducts.$inferSelect;
type Rule = typeof pricingRules.$inferSelect;

export default async function AdminPricingPage() {
  await requirePagePermission("MANAGE_PRICING");
  const [products, activeRules] = await Promise.all([
    db.query.serviceProducts.findMany(),
    db.select().from(pricingRules).where(eq(pricingRules.isActive, true)),
  ]);
  const ruleByProduct = new Map(activeRules.map((r) => [r.serviceProductId, r]));
  const unpriced = products.filter((p) => !ruleByProduct.has(p.id)).length;

  const dataPlans = products.filter((p) => p.serviceType === "DATA");
  const otherServices = products.filter((p) => p.serviceType !== "DATA");

  const items: BrowserItem[] = dataPlans.map((p) => ({
    id: p.id,
    kind: planKind(p.name),
    group: groupOf(p.validity),
    node: renderCard(p, ruleByProduct.get(p.id)),
  }));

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

          <PricingServiceTabs
            tabs={[
              {
                key: "DATA",
                label: "Data",
                count: dataPlans.length,
                content:
                  items.length > 0 ? (
                    <PlanBrowser items={items} />
                  ) : (
                    <EmptyState icon={Tag} title="No data plans yet" hint="Run “Sync plans” to pull the data catalogue." />
                  ),
              },
              ...SERVICE_SECTIONS.map((section) => {
                const list = otherServices.filter((p) => p.serviceType === section.serviceType);
                return {
                  key: section.serviceType,
                  label: section.label,
                  count: list.length,
                  content:
                    list.length === 0 ? (
                      <EmptyState icon={Tag} title={`No ${section.label.toLowerCase()} plans yet`} hint="Run “Sync plans” to pull the catalogue for this service." />
                    ) : section.serviceType === "CABLE" ? (
                      <CableBrowser
                        groups={CABLE_PROVIDERS.map((cp) => ({
                          key: cp.key,
                          label: cp.label,
                          items: list
                            .filter((p) => cableProviderOf(p) === cp.key)
                            .map((p) => ({ id: p.id, node: renderCard(p, ruleByProduct.get(p.id)) })),
                        })).filter((g) => g.items.length > 0)}
                      />
                    ) : (
                      <div className="grid gap-3 md:grid-cols-2">
                        {list.map((p) => renderCard(p, ruleByProduct.get(p.id)))}
                      </div>
                    ),
                };
              }),
            ]}
          />
        </>
      )}
    </div>
  );
}

const SERVICE_SECTIONS: { serviceType: Product["serviceType"]; label: string }[] = [
  { serviceType: "AIRTIME", label: "Airtime" },
  { serviceType: "ELECTRICITY", label: "Electricity" },
  { serviceType: "CABLE", label: "Cable TV" },
];

const CABLE_PROVIDERS: { key: string; label: string }[] = [
  { key: "DSTV", label: "DStv" },
  { key: "GOTV", label: "GOtv" },
  { key: "STARTIMES", label: "StarTimes" },
];

function cableProviderOf(p: Product): string | null {
  const value = (p.metadata as { cableProvider?: unknown } | null)?.cableProvider;
  return typeof value === "string" ? value : null;
}

function renderCard(p: Product, rule: Rule | undefined) {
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
}
