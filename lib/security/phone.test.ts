import { describe, expect, it } from "vitest";
import { normalizeNigerianPhone, parseAndDedupeRecipients, toLocalFormat } from "./phone";

describe("normalizeNigerianPhone", () => {
  it("normalizes all four accepted input formats to the same E.164 value", () => {
    const expected = "+2348012345678";
    expect(normalizeNigerianPhone("08012345678")).toBe(expected);
    expect(normalizeNigerianPhone("8012345678")).toBe(expected);
    expect(normalizeNigerianPhone("2348012345678")).toBe(expected);
    expect(normalizeNigerianPhone("+2348012345678")).toBe(expected);
  });

  it("returns null for an invalid number", () => {
    expect(normalizeNigerianPhone("12345")).toBeNull();
    expect(normalizeNigerianPhone("not a phone number")).toBeNull();
  });

  it("rejects non-Nigerian numbers", () => {
    expect(normalizeNigerianPhone("+14155552671")).toBeNull();
  });
});

describe("toLocalFormat", () => {
  it("converts E.164 back to the 0-prefixed local format providers expect", () => {
    expect(toLocalFormat("+2348012345678")).toBe("08012345678");
  });
});

describe("parseAndDedupeRecipients", () => {
  it("treats the same number in different formats as one recipient, not three", () => {
    const raw = "08012345678, 2348012345678\n+2348012345678";
    const result = parseAndDedupeRecipients(raw);
    expect(result.valid).toHaveLength(1);
    expect(result.duplicateCount).toBe(2);
  });

  it("splits on spaces, commas, semicolons, and newlines", () => {
    const raw = "08012345678,08123456789;09012345678\n07012345678";
    const result = parseAndDedupeRecipients(raw);
    expect(result.valid).toHaveLength(4);
  });

  it("separates invalid fragments from valid ones instead of dropping them silently", () => {
    const raw = "08012345678, not-a-number, 123";
    const result = parseAndDedupeRecipients(raw);
    expect(result.valid).toHaveLength(1);
    expect(result.invalid.length).toBeGreaterThanOrEqual(1);
  });
});
