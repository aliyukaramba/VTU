import { describe, expect, it, vi } from "vitest";

vi.mock("./smartteck/provider", () => ({ SmartteckProvider: class { readonly name = "SMARTTECK"; } }));
vi.mock("./vtpass/provider", () => ({ VtpassProvider: class { readonly name = "VTPASS"; } }));

import { getProviderForService, registeredProviderNames, type ServiceType } from "./router";

describe("provider router", () => {
  it("knows SmartTeck (data) and VTpass (airtime, electricity, cable)", () => {
    expect(registeredProviderNames().sort()).toEqual(["SMARTTECK", "VTPASS"]);
  });

  it("routes data to SmartTeck", () => {
    expect(getProviderForService("DATA").name).toBe("SMARTTECK");
  });

  it("routes airtime, electricity and cable to VTpass", () => {
    for (const service of ["AIRTIME", "ELECTRICITY", "CABLE"] as ServiceType[]) {
      expect(getProviderForService(service).name).toBe("VTPASS");
    }
  });
});
