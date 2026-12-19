import { describe, expect, it } from "vitest";
import { detectNetwork, toLocalNigerian } from "./network-detect";

describe("toLocalNigerian", () => {
  it("converts E.164 to the local 0-prefixed form", () => {
    expect(toLocalNigerian("+2348031234567")).toBe("08031234567");
  });
  it("rejects numbers that are not Nigerian mobile length", () => {
    expect(toLocalNigerian("+2348031234")).toBeNull();
    expect(toLocalNigerian("+447700900123")).toBeNull();
  });
});

describe("detectNetwork", () => {
  it("detects each network from its prefix", () => {
    expect(detectNetwork("+2348031234567")).toBe("MTN");
    expect(detectNetwork("+2348051234567")).toBe("GLO");
    expect(detectNetwork("+2348021234567")).toBe("AIRTEL");
    expect(detectNetwork("+2348091234567")).toBe("9MOBILE");
  });
  it("uses the five-digit MTN ranges for 07025 and 07026", () => {
    expect(detectNetwork("+2347025123456")).toBe("MTN");
    expect(detectNetwork("+2347026123456")).toBe("MTN");
  });
  it("returns null for unknown prefixes", () => {
    expect(detectNetwork("+2340001234567")).toBeNull();
  });
});
