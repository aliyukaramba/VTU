import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { providers } from "@/lib/db/schema";

/** A value of providers.name (the DB enum), for casting provider names from adapters. */
type ProviderName = (typeof providers.$inferSelect)["name"];

const cache = new Map<string, string>();

/**
 * Providers are referenced by their DB row id in provider_transactions,
 * but every provider adapter identifies itself only by `.name` (a
 * plain string). This bridges the two without every call site needing
 * its own query — and without needing the seed script's providers rows
 * re-fetched on every single recipient in a Giveaway batch.
 */
export async function resolveProviderRowId(providerName: string): Promise<string> {
  const cached = cache.get(providerName);
  if (cached) return cached;

  const row = await db.query.providers.findFirst({
    where: eq(providers.name, providerName as ProviderName),
  });
  if (!row) {
    throw new Error(`Provider "${providerName}" is not registered in the providers table — run the seed script`);
  }
  cache.set(providerName, row.id);
  return row.id;
}
