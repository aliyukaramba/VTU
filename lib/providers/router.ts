import { SmartteckProvider } from "./smartteck/provider";
import { VtpassProvider } from "./vtpass/provider";
import type { VTUProvider } from "./types";

export type ServiceType = "DATA" | "AIRTIME" | "ELECTRICITY" | "CABLE";

/**
 * The ONLY place that maps a provider name to a VTUProvider instance.
 *
 *   DATA                          -> SmartTeck (data only)
 *   AIRTIME / ELECTRICITY / CABLE -> VTpass    (sandbox or live, see VTPASS_ENVIRONMENT)
 *
 * To add another provider later, implement VTUProvider, register it
 * here, and route the relevant service to it in resolveProviderName().
 */
const PROVIDER_REGISTRY: Record<string, () => VTUProvider> = {
  smartteck: () => new SmartteckProvider(),
  vtpass: () => new VtpassProvider(),
};

/** Upper-case names of the adapters that exist in code (matches `providers.name` in the database). */
export function registeredProviderNames(): string[] {
  return Object.keys(PROVIDER_REGISTRY).map((n) => n.toUpperCase());
}

let cache: Partial<Record<ServiceType, VTUProvider>> = {};

function resolveProviderName(service: ServiceType): string {
  return service === "DATA" ? "smartteck" : "vtpass";
}

export function getProviderForService(service: ServiceType): VTUProvider {
  const cached = cache[service];
  if (cached) return cached;

  const providerName = resolveProviderName(service);
  const factory = PROVIDER_REGISTRY[providerName];
  if (!factory) {
    throw new Error(
      `Unknown provider "${providerName}" configured for ${service}. ` +
        `Known providers: ${Object.keys(PROVIDER_REGISTRY).join(", ")}`
    );
  }

  const instance = factory();
  cache[service] = instance;
  return instance;
}

/** Test-only escape hatch to reset the memoized provider instances between test cases. */
export function __resetProviderCacheForTests(): void {
  cache = {};
}
