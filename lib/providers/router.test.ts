import { describe, expect, it, vi } from "vitest";

vi.mock("./amigo/provider", () => ({ AmigoProvider: class { readonly name = "AMIGO"; } }));
vi.mock("./vtpass/provider", () => ({ VtpassProvider: class { readonly name = "VTPASS"; } }));

import { getProviderForService, registeredProviderNames, type ServiceType } from "./router";

describe("provider router", () => {
  it("knows Amigo (data) and VTpass (airtime, electricity, cable)", () => {
    expect(registeredProviderNames().sort()).toEqual(["AMIGO", "VTPASS"]);
  });

  it("routes data to Amigo", () => {
    expect(getProviderForService("DATA").name).toBe("AMIGO");
  });

  it("routes airtime, electricity and cable to VTpass", () => {
    for (const service of ["AIRTIME", "ELECTRICITY", "CABLE"] as ServiceType[]) {
      expect(getProviderForService(service).name).toBe("VTPASS");
    }
  });
});
