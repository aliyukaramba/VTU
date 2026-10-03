import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({ db: {} }));

import { parseFilter, parseSort } from "./wallets";

describe("wallet list options", () => {
  it("defaults to customer wallets, highest balance first", () => {
    expect(parseFilter(undefined)).toBe("USER");
    expect(parseSort(undefined)).toBe("balance_desc");
  });

  it("accepts the known options", () => {
    expect(parseFilter("BUSINESS")).toBe("BUSINESS");
    expect(parseFilter("FROZEN")).toBe("FROZEN");
    expect(parseSort("balance_asc")).toBe("balance_asc");
    expect(parseSort("newest")).toBe("newest");
  });

  it("falls back to the defaults for anything unexpected", () => {
    expect(parseFilter("'; drop table wallets;--")).toBe("USER");
    expect(parseSort("balance")).toBe("balance_desc");
  });
});
