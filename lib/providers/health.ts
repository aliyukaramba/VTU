import { and, eq, gte, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { providerHealthLogs, providerTransactions } from "@/lib/db/schema";
import { getProviderForService, type ServiceType } from "./router";
import { resolveProviderRowId } from "./registry-lookup";

const WINDOW_MINUTES = 60;
const MIN_SAMPLE_FOR_RATE = 5; // below this a success rate is noise, not signal
const DEGRADED_BELOW_BPS = 9000; // 90%

export interface HealthCheckResult {
  provider: string;
  status: "HEALTHY" | "DEGRADED" | "DOWN";
  successRateBps: number | null;
  sampleSize: number;
}

/**
 * Probes each provider currently routed for any service, and records
 * one provider_health_logs row per provider (spec §31). Combines two
 * signals so a provider can't look healthy just because its ping works:
 *   - the live healthCheck() probe (is it reachable at all?)
 *   - the last hour of REAL attempts from provider_transactions (are
 *     purchases actually succeeding, and how fast?).
 * Unresolved attempts (succeeded = null, i.e. timeouts) count against
 * the success rate — a provider that times out is not "healthy".
 */
export async function runProviderHealthChecks(): Promise<HealthCheckResult[]> {
  const services: ServiceType[] = ["DATA", "AIRTIME", "ELECTRICITY", "CABLE"];
  const results: HealthCheckResult[] = [];
  const checked = new Set<string>();

  for (const service of services) {
    let provider;
    try {
      provider = getProviderForService(service);
    } catch {
      continue; // service not configured — nothing to check
    }
    if (checked.has(provider.name)) continue;
    checked.add(provider.name);

    const probe = await provider.healthCheck();
    let walletBalanceKobo: number | null = null;
    if (probe.status !== "DOWN") {
      try {
        walletBalanceKobo = (await provider.getBalance()).balanceKobo;
      } catch {
        // balance is best-effort; the probe result still stands
      }
    }

    const providerId = await resolveProviderRowId(provider.name);
    const since = new Date(Date.now() - WINDOW_MINUTES * 60_000);

    const [stats] = await db
      .select({
        total: sql<number>`count(*)::int`,
        succeeded: sql<number>`count(*) filter (where ${providerTransactions.succeeded} = true)::int`,
      })
      .from(providerTransactions)
      .where(and(eq(providerTransactions.providerId, providerId), gte(providerTransactions.createdAt, since)));

    const total = stats?.total ?? 0;
    const successRateBps = total >= MIN_SAMPLE_FOR_RATE ? Math.round(((stats?.succeeded ?? 0) / total) * 10000) : null;

    let status: HealthCheckResult["status"] = probe.status;
    if (status === "HEALTHY" && successRateBps !== null && successRateBps < DEGRADED_BELOW_BPS) {
      status = "DEGRADED";
    }

    await db.insert(providerHealthLogs).values({
      providerId,
      status,
      walletBalanceKobo,
      successRateBps,
      avgResponseMs: probe.latencyMs,
      sampleSize: total,
    });

    results.push({ provider: provider.name, status, successRateBps, sampleSize: total });
  }

  return results;
}

/** Old snapshots are only useful for a short trend; keep 14 days. */
export async function pruneHealthLogs(): Promise<void> {
  const cutoff = new Date(Date.now() - 14 * 24 * 60 * 60_000);
  await db.delete(providerHealthLogs).where(sql`${providerHealthLogs.checkedAt} < ${cutoff}`);
}
