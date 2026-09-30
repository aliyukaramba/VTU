import { describe, expect, it } from "vitest";
import { addKobo, applyBpsMargin, formatNaira, koboToNaira, nairaToKobo, subtractKobo } from "./money";

describe("nairaToKobo", () => {
  it("converts whole naira amounts exactly", () => {
    expect(nairaToKobo(1000)).toBe(100000);
    expect(nairaToKobo(0.5)).toBe(50);
  });

  it("avoids the classic float rounding trap (19.99 * 100)", () => {
    // 19.99 * 100 in raw JS float math is 1998.9999999999998 —
    // nairaToKobo must still return exactly 1999.
    expect(nairaToKobo(19.99)).toBe(1999);
  });

  it("rejects negative amounts", () => {
    expect(() => nairaToKobo(-5)).toThrow();
  });
});

describe("koboToNaira / formatNaira", () => {
  it("round-trips cleanly", () => {
    expect(koboToNaira(150000)).toBe(1500);
  });

  it("formats as Nigerian naira currency", () => {
    const formatted = formatNaira(100000);
    expect(formatted).toContain("1,000");
  });

  it("rejects non-integer kobo", () => {
    // @ts-expect-error — deliberately passing a non-integer to verify the guard
    expect(() => koboToNaira(100.5)).toThrow();
  });
});

describe("addKobo / subtractKobo", () => {
  it("adds multiple kobo amounts", () => {
    expect(addKobo(100, 200, 300)).toBe(600);
  });

  it("throws on subtraction that would go negative", () => {
    expect(() => subtractKobo(100, 200)).toThrow();
  });

  it("allows subtraction to exactly zero", () => {
    expect(subtractKobo(500, 500)).toBe(0);
  });
});

describe("applyBpsMargin", () => {
  it("applies a positive basis-point margin", () => {
    // 10% margin = 1000 bps
    expect(applyBpsMargin(10000, 1000)).toBe(11000);
  });

  it("applies a zero margin as a no-op", () => {
    expect(applyBpsMargin(5000, 0)).toBe(5000);
  });
});
