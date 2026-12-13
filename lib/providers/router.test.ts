import { describe, expect, it, vi } from "vitest";

vi.mock("./boltnet/provider", () => ({ BoltnetProvider: class { readonly name = "BOLTNET"; } }));
vi.mock("./vtpass/provider", () => ({ VtpassProvider: class { readonly name = "VTPASS"; } }));

import { getProviderByName, getProviderForService, registeredProviderNames, type ServiceType } from "./router";

describe("provider router", () => {
  it("knows Boltnet (data) and VTpass (airtime, electricity, cable)", () => {
    expect(registeredProviderNames().sort()).toEqual(["BOLTNET", "VTPASS"]);
  });

  it("routes data to Boltnet", () => {
    expect(getProviderForService("DATA").name).toBe("BOLTNET");
  });

  it.each<ServiceType>(["AIRTIME", "ELECTRICITY", "CABLE"])("routes %s to VTpass", (service) => {
    expect(getProviderForService(service).name).toBe("VTPASS");
  });

  it("looks providers up by name, and returns null for unknown or removed names", () => {
    expect(getProviderByName("BOLTNET")?.name).toBe("BOLTNET");
    expect(getProviderByName("SMARTTECK")).toBeNull();
    expect(getProviderByName("AMIGO")).toBeNull();
  });
});
