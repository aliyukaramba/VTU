import { beforeEach, describe, expect, it, vi } from "vitest";

const { findFirst } = vi.hoisted(() => ({ findFirst: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: { query: { providers: { findFirst } } } }));
vi.mock("./router", () => ({ getProviderForService: vi.fn(() => ({ name: "SMARTTECK" })) }));

import { invalidateProviderAvailability, isProviderEnabledForService } from "./availability";
import { getProviderForService } from "./router";

describe("isProviderEnabledForService", () => {
  beforeEach(() => {
    findFirst.mockReset();
    invalidateProviderAvailability("SMARTTECK");
    vi.mocked(getProviderForService).mockReturnValue({ name: "SMARTTECK" } as never);
  });

  it("is true when the provider row is enabled", async () => {
    findFirst.mockResolvedValue({ isEnabled: true });
    expect(await isProviderEnabledForService("DATA")).toBe(true);
  });

  it("is false when an admin disabled the provider", async () => {
    findFirst.mockResolvedValue({ isEnabled: false });
    expect(await isProviderEnabledForService("DATA")).toBe(false);
  });

  it("fails open when the provider has no row", async () => {
    findFirst.mockResolvedValue(undefined);
    expect(await isProviderEnabledForService("DATA")).toBe(true);
  });

  it("fails open when the lookup throws", async () => {
    findFirst.mockRejectedValue(new Error("db down"));
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await isProviderEnabledForService("DATA")).toBe(true);
    spy.mockRestore();
  });

  it("fails open when no provider serves the service", async () => {
    vi.mocked(getProviderForService).mockImplementation(() => {
      throw new Error("not configured");
    });
    expect(await isProviderEnabledForService("CABLE")).toBe(true);
    expect(findFirst).not.toHaveBeenCalled();
  });

  it("serves from cache until invalidated", async () => {
    findFirst.mockResolvedValue({ isEnabled: false });
    expect(await isProviderEnabledForService("DATA")).toBe(false);
    findFirst.mockResolvedValue({ isEnabled: true });
    expect(await isProviderEnabledForService("DATA")).toBe(false); // cached
    invalidateProviderAvailability("SMARTTECK");
    expect(await isProviderEnabledForService("DATA")).toBe(true);
  });
});
