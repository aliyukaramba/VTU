import { env } from "@/lib/env";
import { SmartteckProvider } from "./smartteck/provider";
import { BoltnetProvider } from "./boltnet/provider";
import { VtpassProvider } from "./vtpass/provider";
import type { VTUProvider } from "./types";

export type ServiceType = "DATA" | "AIRTIME" | "ELECTRICITY" | "CABLE";

/**
 * The ONLY place that maps a provider name to a VTUProvider instance.
 *
 *   DATA                          -> DATA_PROVIDER: SmartTeck (default) or Boltnet
 *   AIRTIME / ELECTRICITY / CABLE -> VTpass    (sandbox or live, see VTPASS_ENVIRONMENT)
 *
 * To add another provider later, implement VTUProvider, register it
 * here, and route the relevant service to it in resolveProviderName().
 */
const PROVIDER_REGISTRY: Record<string, () => VTUProvider> = {
  smartteck: () => new SmartteckProvider(),
  boltnet: () => new BoltnetProvider(),
  vtpass: () => new VtpassProvider(),
};

/** Upper-case names of the adapters that exist in code (matches `providers.name` in the database). */
export function registeredProviderNames(): string[] {
  return Object.keys(PROVIDER_REGISTRY).map((n) => n.toUpperCase());
}

let cache: Partial<Record<ServiceType, VTUProvider>> = {};
const byName = new Map<string, VTUProvider>();

function resolveProviderName(service: ServiceType): string {
  return service === "DATA" ? env.DATA_PROVIDER : "vtpass";
}

function instantiate(providerName: string, service: string): VTUProvider {
  const factory = PROVIDER_REGISTRY[providerName];
  if (!factory) {
    throw new Error(
      `Unknown provider "${providerName}" configured for ${service}. ` +
        `Known providers: ${Object.keys(PROVIDER_REGISTRY).join(", ")}`
    );
  }
  return factory();
}

export function getProviderForService(service: ServiceType): VTUProvider {
  const cached = cache[service];
  if (cached) return cached;

  const instance = instantiate(resolveProviderName(service), service);
  cache[service] = instance;
  return instance;
}

/**
 * The adapter for a provider row name (e.g. "BOLTNET"), or null if this code has no such adapter.
 * Reconciliation uses this so a purchase is requeried against the provider that actually handled it,
 * even after DATA_PROVIDER has been switched.
 */
export function getProviderByName(providerName: string): VTUProvider | null {
  const key = providerName.toLowerCase();
  if (!PROVIDER_REGISTRY[key]) return null;
  let instance = byName.get(key);
  if (!instance) {
    instance = instantiate(key, providerName);
    byName.set(key, instance);
  }
  return instance;
}

/** Test-only escape hatch to reset the memoized provider instances between test cases. */
export function __resetProviderCacheForTests(): void {
  cache = {};
  byName.clear();
}
