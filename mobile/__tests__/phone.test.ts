import { looksLikeNigerianPhone } from "@/utils/phone";

describe("looksLikeNigerianPhone (client hint only)", () => {
  it.each(["08012345678", "0801 234 5678", "+2348012345678", "2348012345678", "8012345678"])("accepts %s", (n) => {
    expect(looksLikeNigerianPhone(n)).toBe(true);
  });

  it.each(["", "abc", "123", "0801234567890123"])("rejects %s", (n) => {
    expect(looksLikeNigerianPhone(n)).toBe(false);
  });
});
