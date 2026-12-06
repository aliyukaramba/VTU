import { formatKobo, koboToNaira } from "@/utils/money";

describe("money", () => {
  it("converts kobo to naira", () => {
    expect(koboToNaira(150_000)).toBe(1500);
  });

  it("formats kobo as Naira with two decimals", () => {
    const out = formatKobo(123_456);
    expect(out).toContain("1,234.56");
    expect(out).toMatch(/₦|NGN/);
  });

  it("formats zero", () => {
    expect(formatKobo(0)).toContain("0.00");
  });
});
