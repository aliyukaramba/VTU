import { and, eq, ne } from "drizzle-orm";
import { db } from "@/lib/db";
import { pricingRules, serviceProducts } from "@/lib/db/schema";
import { getProviderForService } from "./router";
import type { NetworkCode } from "./types";
import { resolveProviderRowId } from "./registry-lookup";
import { invalidatePriceCache } from "@/lib/pricing/service";
import { recordAuditLog } from "@/lib/security/audit";

export interface SyncResult {
  provider: string;
  fetched: number;
  created: number;
  updated: number;
  pausedRemoved: number;
  pausedBelowCost: number;
  skippedInvalid: number;
}

const MAX_LOGGED_CHANGES = 50;

/** One provider-catalogue entry in the shape service_products stores, whatever the service. */
interface CatalogueRow {
  providerPlanId: string;
  network: NetworkCode | null;
  name: string;
  capacity: string | null;
  validity: string | null;
  providerCostKobo: number;
  metadata?: Record<string, unknown>;
  /** Lets a ₦0 cost through: only for share plans, never for a plan whose price failed to parse. */
  allowZeroCost?: boolean;
}

/**
 * Mirrors the provider's live DATA plan catalogue into service_products
 * (spec §9). Rules this deliberately enforces:
 *
 *  - Never deletes. A plan the provider no longer lists is set to
 *    PAUSED, so historical transactions keep pointing at a real row.
 *  - Refuses to run on an empty catalogue. An empty response is far
 *    more likely an outage or a parse problem than "the provider
 *    removed every plan", and acting on it would pause the whole shop.
 *  - Never auto-creates a selling price. New plans arrive with NO
 *    pricing rule, so they can't be sold until an admin sets a price —
 *    guessing a margin here would silently decide the business's
 *    pricing. (resolvePrice throws for a product with no active rule.)
 *  - If a provider cost rises above the current consumer price, the
 *    plan is PAUSED rather than sold at a guaranteed loss.
 *  - Plans with a non-positive cost are skipped as invalid: it usually
 *    means the price field wasn't parsed (see the Boltnet client's
 *    unverified-response-shape caveat), and a ₦0 cost would defeat the
 *    below-cost check above.
 */
export async function syncDataPlans(): Promise<SyncResult> {
  const provider = getProviderForService("DATA");
  const plans = await provider.getDataPlans();
  return syncCatalogue(
    "DATA",
    provider.name,
    plans.map((p) => ({
      providerPlanId: p.providerPlanId,
      network: p.network,
      name: p.name,
      capacity: p.capacity,
      validity: p.validity,
      providerCostKobo: p.providerCostKobo,
      allowZeroCost: p.zeroCostShare === true,
    })),
    "PLAN_SYNC"
  );
}

export interface SyncAllResult extends SyncResult {
  data: SyncResult;
  cable?: SyncResult;
  /** Set when the cable sync failed (e.g. VTpass keys not configured yet). Data sync is unaffected. */
  cableError?: string;
}

/**
 * Data plans (required) + cable bouquets (best-effort). A data failure throws exactly as before; a
 * cable failure is reported in `cableError` and never hides a successful data sync. The top-level
 * counts are the sum of both, so existing callers that read created/updated/paused keep working.
 */
export async function syncAllPlans(): Promise<SyncAllResult> {
  const data = await syncDataPlans();
  let cable: SyncResult | undefined;
  let cableError: string | undefined;
  try {
    cable = await syncCablePlans();
  } catch (err) {
    cableError = err instanceof Error ? err.message : "Cable sync failed";
    console.error("[sync] cable plan sync failed", err);
  }
  const sum = (k: keyof Omit<SyncResult, "provider">) => data[k] + (cable?.[k] ?? 0);
  return {
    provider: cable ? `${data.provider}+${cable.provider}` : data.provider,
    fetched: sum("fetched"),
    created: sum("created"),
    updated: sum("updated"),
    pausedRemoved: sum("pausedRemoved"),
    pausedBelowCost: sum("pausedBelowCost"),
    skippedInvalid: sum("skippedInvalid"),
    data,
    cable,
    cableError,
  };
}

/**
 * Same rules as syncDataPlans, for the cable bouquets the CABLE provider (VTpass) lists. New
 * bouquets arrive UNPRICED, so none can be sold until an admin sets a price on the Pricing page.
 */
export async function syncCablePlans(): Promise<SyncResult> {
  const provider = getProviderForService("CABLE");
  if (!provider.getCablePlans) {
    throw new Error(`${provider.name} does not list cable bouquets`);
  }
  const plans = await provider.getCablePlans();
  return syncCatalogue(
    "CABLE",
    provider.name,
    plans.map((p) => ({
      providerPlanId: p.providerPlanId,
      network: null,
      name: p.name,
      capacity: null,
      validity: null,
      providerCostKobo: p.providerCostKobo,
      metadata: { cableProvider: p.cableProvider },
    })),
    "CABLE_PLAN_SYNC"
  );
}

async function syncCatalogue(
  serviceType: "DATA" | "CABLE",
  providerName: string,
  plans: CatalogueRow[],
  auditAction: string
): Promise<SyncResult> {
  const providerId = await resolveProviderRowId(providerName);

  if (plans.length === 0) {
    throw new Error(`${providerName} returned an empty plan catalogue — refusing to sync (possible outage or parse failure)`);
  }

  // Products still listed under another provider for this service (for example the old Amigo data
  // plans) carry that provider's plan ids. Pause them so a purchase can't reach the wrong provider with the
  // wrong plan. This runs after the empty-catalogue check, so an outage can't pause everything.
  await db
    .update(serviceProducts)
    .set({ status: "PAUSED", metadata: { pausedReason: "PROVIDER_REPLACED" }, lastSyncedAt: new Date() })
    .where(
      and(
        eq(serviceProducts.serviceType, serviceType),
        ne(serviceProducts.providerId, providerId),
        eq(serviceProducts.status, "ACTIVE")
      )
    );

  const existing = await db.query.serviceProducts.findMany({
    where: and(eq(serviceProducts.providerId, providerId), eq(serviceProducts.serviceType, serviceType)),
  });
  const existingByPlanId = new Map(existing.map((p) => [p.providerPlanId, p]));

  const result: SyncResult = {
    provider: providerName,
    fetched: plans.length,
    created: 0,
    updated: 0,
    pausedRemoved: 0,
    pausedBelowCost: 0,
    skippedInvalid: 0,
  };
  const changes: Record<string, unknown>[] = [];
  const seen = new Set<string>();
  const now = new Date();

  for (const plan of plans) {
    const costOk = plan.allowZeroCost ? plan.providerCostKobo >= 0 : plan.providerCostKobo > 0;
    if (!Number.isInteger(plan.providerCostKobo) || !costOk) {
      result.skippedInvalid += 1;
      continue;
    }
    seen.add(plan.providerPlanId);
    const current = existingByPlanId.get(plan.providerPlanId);

    if (!current) {
      await db.insert(serviceProducts).values({
        providerId,
        providerPlanId: plan.providerPlanId,
        serviceType,
        network: plan.network,
        name: plan.name,
        capacity: plan.capacity,
        validity: plan.validity,
        providerCostKobo: plan.providerCostKobo,
        status: "ACTIVE",
        metadata: plan.metadata,
        lastSyncedAt: now,
      });
      result.created += 1;
      if (changes.length < MAX_LOGGED_CHANGES) changes.push({ planId: plan.providerPlanId, change: "created" });
      continue;
    }

    const costChanged = current.providerCostKobo !== plan.providerCostKobo;
    let nextStatus = current.status;

    // Plans we paused ourselves (removed by the provider, or below cost)
    // are re-evaluated on every sync: they come back ACTIVE when the
    // reason no longer applies. A plan an admin paused by hand has no
    // pausedReason and is left alone. The below-cost check just below
    // re-pauses it straight away if the price is still too low.
    const pausedReason = (current.metadata as { pausedReason?: string } | null)?.pausedReason;
    if (current.status === "PAUSED" && (pausedReason === "REMOVED_BY_PROVIDER" || pausedReason === "BELOW_COST")) {
      nextStatus = "ACTIVE";
    }

    let pausedForLoss = false;
    if (costChanged || nextStatus === "ACTIVE") {
      const rule = await db.query.pricingRules.findFirst({
        where: and(eq(pricingRules.serviceProductId, current.id), eq(pricingRules.isActive, true)),
      });
      if (rule && rule.consumerPriceKobo < plan.providerCostKobo) {
        nextStatus = "PAUSED";
        pausedForLoss = true;
        result.pausedBelowCost += 1;
      }
    }

    if (costChanged || nextStatus !== current.status || current.name !== plan.name) {
      await db
        .update(serviceProducts)
        .set({
          name: plan.name,
          capacity: plan.capacity,
          validity: plan.validity,
          providerCostKobo: plan.providerCostKobo,
          status: nextStatus,
          metadata: pausedForLoss
            ? { ...(current.metadata ?? {}), pausedReason: "BELOW_COST" }
            : nextStatus === "ACTIVE"
              ? Object.fromEntries(Object.entries(current.metadata ?? {}).filter(([k]) => k !== "pausedReason"))
              : current.metadata,
          lastSyncedAt: now,
        })
        .where(eq(serviceProducts.id, current.id));
      invalidatePriceCache(current.id);
      result.updated += 1;
      if (changes.length < MAX_LOGGED_CHANGES) {
        changes.push({
          planId: plan.providerPlanId,
          change: pausedForLoss ? "paused_below_cost" : "updated",
          oldCostKobo: current.providerCostKobo,
          newCostKobo: plan.providerCostKobo,
        });
      }
    } else {
      await db.update(serviceProducts).set({ lastSyncedAt: now }).where(eq(serviceProducts.id, current.id));
    }
  }

  for (const product of existing) {
    if (seen.has(product.providerPlanId) || product.status !== "ACTIVE") continue;
    await db
      .update(serviceProducts)
      .set({ status: "PAUSED", metadata: { ...(product.metadata ?? {}), pausedReason: "REMOVED_BY_PROVIDER" }, lastSyncedAt: now })
      .where(eq(serviceProducts.id, product.id));
    invalidatePriceCache(product.id);
    result.pausedRemoved += 1;
    if (changes.length < MAX_LOGGED_CHANGES) changes.push({ planId: product.providerPlanId, change: "paused_removed" });
  }

  await recordAuditLog({
    actor: "SYSTEM",
    action: auditAction,
    entity: "provider",
    entityId: providerId,
    metadata: { ...result, changes },
  });

  return result;
}
