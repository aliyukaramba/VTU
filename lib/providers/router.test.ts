import { describe, expect, it, vi } from "vitest";

vi.mock("./smartteck/provider", () => ({ SmartteckProvider: class { readonly name = "SMARTTECK"; } }));
vi.mock("./boltnet/provider", () => ({ BoltnetProvider: class { readonly name = "BOLTNET"; } }));
vi.mock("./vtpass/provider", () => ({ VtpassProvider: class { readonly name = "VTPASS"; } }));

import { getProviderByName, getProviderForService, registeredProviderNames, type ServiceType } from "./router";

describe("provider router", () => {
  it("knows SmartTeck and Boltnet (data) and VTpass (airtime, electricity, cable)", () => {
    expect(registeredProviderNames().sort()).toEqual(["BOLTNET", "SMARTTECK", "VTPASS"]);
  });

  it("routes data to SmartTeck by default (DATA_PROVIDER unset)", () => {
    expect(getProviderForService("DATA").name).toBe("SMARTTECK");
  });

  it("looks providers up by name, so reconciliation can requery the one that handled a purchase", () => {
    expect(getProviderByName("BOLTNET")?.name).toBe("BOLTNET");
    expect(getProviderByName("SMARTTECK")?.name).toBe("SMARTTECK");
    expect(getProviderByName("AMIGO")).toBeNull();
  });

  it("routes airtime, electricity and cable to VTpass", () => {
    for (const service of ["AIRTIME", "ELECTRICITY", "CABLE"] as ServiceType[]) {
      expect(getProviderForService(service).name).toBe("VTPASS");
    }
  });
});
