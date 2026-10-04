import { and, desc, eq, gte, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { providerHealthLogs, providerTransactions } from "@/lib/db/schema";
import { getSettings } from "@/lib/settings/service";
import { registeredProviderNames } from "@/lib/providers/router";

export interface ProviderOverview {
  id: string;
  name: string;
  isEnabled: boolean;
  isPrimary: boolean;
  supportedServices: string[];
  health: {
    status: "HEALTHY" | "DEGRADED" | "DOWN";
    walletBalanceKobo: number | null;
    successRateBps: number | null;
    avgResponseMs: number | null;
    sampleSize: number;
    checkedAt: Date;
  } | null;
  /** Real purchase attempts in the last 24h, from provider_transactions. */
  attempts24h: { total: number; succeeded: number; failed: number; unresolved: number };
  lowBalanceThresholdKobo: number;
  lowBalance: boolean;
}

export async function getProviderOverview(): Promise<ProviderOverview[]> {
  const since = new Date(Date.now() - 24 * 60 * 60_000);
  const [rows, settings] = await Promise.all([db.query.providers.findMany(), getSettings()]);
  // Only providers that have an adapter in code. An old database row for a provider we no longer ship would otherwise show up here.
  const known = new Set(registeredProviderNames());
  const all = rows.filter((p) => known.has(p.name));
  const threshold = settings.limits.lowBalanceThresholdKobo;

  return Promise.all(
    all.map(async (p) => {
      const [[latest], [stats]] = await Promise.all([
        db
          .select()
          .from(providerHealthLogs)
          .where(eq(providerHealthLogs.providerId, p.id))
          .orderBy(desc(providerHealthLogs.checkedAt))
          .limit(1),
        db
          .select({
            total: sql<number>`count(*)::int`,
            succeeded: sql<number>`count(*) filter (where ${providerTransactions.succeeded} = true)::int`,
            failed: sql<number>`count(*) filter (where ${providerTransactions.succeeded} = false)::int`,
            unresolved: sql<number>`count(*) filter (where ${providerTransactions.succeeded} is null)::int`,
          })
          .from(providerTransactions)
          .where(and(eq(providerTransactions.providerId, p.id), gte(providerTransactions.createdAt, since))),
      ]);

      const balance = latest?.walletBalanceKobo ?? null;
      return {
        id: p.id,
        name: p.name,
        isEnabled: p.isEnabled,
        isPrimary: p.isPrimary,
        supportedServices: p.supportedServices,
        health: latest
          ? {
              status: latest.status,
              walletBalanceKobo: balance,
              successRateBps: latest.successRateBps,
              avgResponseMs: latest.avgResponseMs,
              sampleSize: latest.sampleSize,
              checkedAt: latest.checkedAt,
            }
          : null,
        attempts24h: {
          total: stats?.total ?? 0,
          succeeded: stats?.succeeded ?? 0,
          failed: stats?.failed ?? 0,
          unresolved: stats?.unresolved ?? 0,
        },
        lowBalanceThresholdKobo: threshold,
        lowBalance: balance !== null && balance < threshold,
      };
    })
  );
}

/** Time of the newest health snapshot for any provider, or null if none exist. */
export async function lastHealthCheckAt(): Promise<Date | null> {
  const [row] = await db
    .select({ at: providerHealthLogs.checkedAt })
    .from(providerHealthLogs)
    .orderBy(desc(providerHealthLogs.checkedAt))
    .limit(1);
  return row?.at ?? null;
}
