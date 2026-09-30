import { env } from "@/lib/env";
import { AmigoProvider } from "./amigo/provider";
import { ClubKonnectProvider } from "./clubkonnect/provider";
import { MockProvider } from "./mock/provider";
import type { VTUProvider } from "./types";

export type ServiceType = "DATA" | "AIRTIME" | "ELECTRICITY" | "CABLE";

/**
 * The ONLY place that maps a provider name string (from env or, later,
 * the `providers` DB table for admin-configurable routing) to an actual
 * VTUProvider instance. Everything else — the transaction engine, API
 * routes, Giveaway processor — asks this module "give me the provider
 * for DATA" and never imports AmigoProvider/MockProvider directly.
 *
 * This satisfies spec §69 (PRIMARY_DATA_PROVIDER=amigo, swappable
 * later) and §32 (failover is a deliberate, reconciled decision, never
 * automatic mid-timeout — see lib/reconciliation/).
 */
const PROVIDER_REGISTRY: Record<string, () => VTUProvider> = {
  amigo: () => new AmigoProvider(),
  clubkonnect: () => new ClubKonnectProvider(),
  mock: () => new MockProvider(),
};

let cache: Partial<Record<ServiceType, VTUProvider>> = {};

function resolveProviderName(service: ServiceType): string {
  switch (service) {
    case "DATA":
      return env.PRIMARY_DATA_PROVIDER;
    case "AIRTIME":
      return env.PRIMARY_AIRTIME_PROVIDER ?? "clubkonnect";
    case "ELECTRICITY":
      return env.PRIMARY_ELECTRICITY_PROVIDER ?? "clubkonnect";
    case "CABLE":
      return env.PRIMARY_CABLE_PROVIDER ?? "clubkonnect";
  }
}

export function getProviderForService(service: ServiceType): VTUProvider {
  const cached = cache[service];
  if (cached) return cached;

  const providerName = resolveProviderName(service).toLowerCase();

  if (providerName === "mock" && env.AMIGO_ENVIRONMENT === "live") {
    // Second layer of protection (beyond the seed script's isEnabled
    // flag) against the mock provider ever firing in a live-money
    // environment because of a misconfigured env var.
    throw new Error(
      `Refusing to route ${service} to the mock provider while AMIGO_ENVIRONMENT=live`
    );
  }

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
