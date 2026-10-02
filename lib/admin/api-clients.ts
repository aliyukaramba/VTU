import { desc, eq, gte, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { apiClients, apiKeys, apiUsage, businesses } from "@/lib/db/schema";

/** All API clients across every business, with key counts and 24h request volume. */
export async function listApiClients() {
  const since = new Date(Date.now() - 24 * 60 * 60_000);

  const [clients, keyCounts, usage] = await Promise.all([
    db
      .select({
        id: apiClients.id,
        name: apiClients.name,
        isActive: apiClients.isActive,
        rateLimitPerMinute: apiClients.rateLimitPerMinute,
        createdAt: apiClients.createdAt,
        businessId: apiClients.businessId,
        businessName: businesses.name,
      })
      .from(apiClients)
      .leftJoin(businesses, eq(businesses.id, apiClients.businessId))
      .orderBy(desc(apiClients.createdAt))
      .limit(200),
    db
      .select({
        apiClientId: apiKeys.apiClientId,
        active: sql<number>`count(*) filter (where ${apiKeys.status} = 'ACTIVE')::int`,
        total: sql<number>`count(*)::int`,
      })
      .from(apiKeys)
      .groupBy(apiKeys.apiClientId),
    db
      .select({
        apiClientId: apiKeys.apiClientId,
        requests: sql<number>`count(*)::int`,
        errors: sql<number>`count(*) filter (where ${apiUsage.statusCode} >= 500)::int`,
      })
      .from(apiUsage)
      .innerJoin(apiKeys, eq(apiKeys.id, apiUsage.apiKeyId))
      .where(gte(apiUsage.createdAt, since))
      .groupBy(apiKeys.apiClientId),
  ]);

  const keysBy = new Map(keyCounts.map((k) => [k.apiClientId, k]));
  const usageBy = new Map(usage.map((u) => [u.apiClientId, u]));

  return clients.map((c) => ({
    ...c,
    activeKeys: keysBy.get(c.id)?.active ?? 0,
    totalKeys: keysBy.get(c.id)?.total ?? 0,
    requests24h: usageBy.get(c.id)?.requests ?? 0,
    errors24h: usageBy.get(c.id)?.errors ?? 0,
  }));
}
