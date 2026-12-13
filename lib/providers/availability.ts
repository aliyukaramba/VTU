import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { providers } from "@/lib/db/schema";
import { TtlCache } from "@/lib/cache/ttl-cache";
import { getProviderForService, type ServiceType } from "./router";

// Short TTL: the admin toggle also clears this cache on the instance that
// handled it, and other instances catch up within seconds.
/** A value of providers.name (the DB enum), for casting provider names from adapters. */
type ProviderName = (typeof providers.$inferSelect)["name"];

const cache = new TtlCache<boolean>(10_000);

/**
 * Is the provider that serves this service switched on by an admin?
 *
 * Fails OPEN on purpose: if the provider has no row, or the lookup
 * fails, purchases keep working. The kill switch exists to stop sales
 * deliberately; a missing row or a database blip must never stop them
 * by accident.
 */
export async function isProviderEnabledForService(service: ServiceType): Promise<boolean> {
  let name: string;
  try {
    name = getProviderForService(service).name;
  } catch {
    return true; // service not routed to any provider — nothing for us to block
  }

  const cached = cache.get(name);
  if (cached !== undefined) return cached;

  try {
    const row = await db.query.providers.findFirst({ where: eq(providers.name, name as ProviderName) });
    const enabled = row ? row.isEnabled : true;
    cache.set(name, enabled);
    return enabled;
  } catch (err) {
    console.error("[providers] enabled lookup failed — failing open", err);
    return true;
  }
}

/** Call right after an admin flips a provider so this instance reflects it immediately. */
export function invalidateProviderAvailability(providerName: string): void {
  cache.delete(providerName);
}
