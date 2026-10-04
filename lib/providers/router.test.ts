import { describe, expect, it, vi } from "vitest";

vi.mock("./amigo/provider", () => ({ AmigoProvider: class { readonly name = "AMIGO"; } }));

import { getProviderForService, registeredProviderNames, type ServiceType } from "./router";

describe("provider router", () => {
  it("knows exactly one provider: Amigo", () => {
    expect(registeredProviderNames()).toEqual(["AMIGO"]);
  });

  it("routes every service to Amigo", () => {
    for (const service of ["DATA", "AIRTIME", "ELECTRICITY", "CABLE"] as ServiceType[]) {
      expect(getProviderForService(service).name).toBe("AMIGO");
    }
  });
});
