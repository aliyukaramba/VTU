import { describe, expect, it } from "vitest";
import {
  KOBO_PER_SC,
  REFERRAL_CODE_ALPHABET,
  REFERRAL_CODE_LENGTH,
  isWellFormedReferralCode,
  makeReferralCode,
  normalizeReferralCode,
  rewardFor,
  scSpendFromMetadata,
  splitPurchase,
  cashRevenueKobo,
} from "./rules";

describe("makeReferralCode", () => {
  it("builds an 8-character code from the alphabet only", () => {
    const code = makeReferralCode((n) => n - 1);
    expect(code).toHaveLength(REFERRAL_CODE_LENGTH);
    expect(code).toBe(REFERRAL_CODE_ALPHABET.slice(-1).repeat(REFERRAL_CODE_LENGTH));
  });

  it("never produces ambiguous characters", () => {
    expect(REFERRAL_CODE_ALPHABET).not.toMatch(/[0O1I]/);
  });

  it("generated codes pass the well-formed check", () => {
    let i = 0;
    const code = makeReferralCode((n) => (i++ * 7) % n);
    expect(isWellFormedReferralCode(code)).toBe(true);
  });
});

describe("isWellFormedReferralCode / normalizeReferralCode", () => {
  it("accepts a valid code", () => {
    expect(isWellFormedReferralCode("ABCD2345")).toBe(true);
  });
  it("rejects wrong length, lowercase and ambiguous characters", () => {
    expect(isWellFormedReferralCode("ABC2345")).toBe(false);
    expect(isWellFormedReferralCode("abcd2345")).toBe(false);
    expect(isWellFormedReferralCode("ABCD0345")).toBe(false);
    expect(isWellFormedReferralCode("ABCD1345")).toBe(false);
  });
  it("normalizes case and surrounding whitespace before the check", () => {
    expect(normalizeReferralCode("  abcd2345 ")).toBe("ABCD2345");
  });
});

describe("splitPurchase", () => {
  it("uses no SC when none is requested", () => {
    expect(splitPurchase(500_00, 0, 100)).toEqual({ scSpend: 0, nairaKobo: 500_00 });
  });

  it("covers part of the price with SC and charges the rest in naira", () => {
    // ₦500 purchase, 200 SC requested => ₦200 in SC, ₦300 from wallet
    expect(splitPurchase(500 * KOBO_PER_SC, 200, 300)).toEqual({ scSpend: 200, nairaKobo: 300 * KOBO_PER_SC });
  });

  it("can cover the whole price with SC, leaving nothing to charge in naira", () => {
    expect(splitPurchase(100 * KOBO_PER_SC, 100, 100)).toEqual({ scSpend: 100, nairaKobo: 0 });
  });

  it("keeps the kobo remainder in naira when the price isn't a whole naira", () => {
    // ₦500.75: 500 SC cover ₦500, ₦0.75 stays in naira
    expect(splitPurchase(50_075, 500, 1000)).toEqual({ scSpend: 500, nairaKobo: 75 });
  });

  it("rejects more SC than the user has", () => {
    expect(() => splitPurchase(500_00, 201, 200)).toThrow(RangeError);
  });

  it("rejects more SC than the purchase price", () => {
    expect(() => splitPurchase(500_00, 501, 1000)).toThrow(RangeError);
  });

  it("rejects negative or fractional amounts", () => {
    expect(() => splitPurchase(500_00, -1, 10)).toThrow(RangeError);
    expect(() => splitPurchase(500_00, 1.5, 10)).toThrow(RangeError);
  });
});

describe("rewardFor", () => {
  const on = { enabled: true, rewardSc: 50, maxRewardsPerReferrer: 3 };

  it("pays the configured amount when enabled and under the cap", () => {
    expect(rewardFor(on, 0)).toBe(50);
    expect(rewardFor(on, 2)).toBe(50);
  });

  it("pays nothing once the referrer is at their cap", () => {
    expect(rewardFor(on, 3)).toBe(0);
    expect(rewardFor(on, 10)).toBe(0);
  });

  it("pays nothing when the program is switched off", () => {
    expect(rewardFor({ ...on, enabled: false }, 0)).toBe(0);
  });

  it("pays nothing when the reward is set to zero", () => {
    expect(rewardFor({ ...on, rewardSc: 0 }, 0)).toBe(0);
  });
});

describe("cashRevenueKobo", () => {
  it("counts the full price when no SC is used", () => {
    expect(cashRevenueKobo(500_00, 0)).toBe(500_00);
  });
  it("excludes the SC part, since no cash came in for it", () => {
    // ₦500 purchase, 200 SC: only ₦300 is cash
    expect(cashRevenueKobo(500_00, 200)).toBe(300_00);
  });
  it("is zero when SC covers the whole price", () => {
    expect(cashRevenueKobo(100_00, 100)).toBe(0);
  });
});

describe("scSpendFromMetadata", () => {
  it("reads a positive whole SC value", () => {
    expect(scSpendFromMetadata({ scSpend: 120 })).toBe(120);
  });
  it("treats missing, zero, negative and fractional values as no SC", () => {
    expect(scSpendFromMetadata(undefined)).toBe(0);
    expect(scSpendFromMetadata(null)).toBe(0);
    expect(scSpendFromMetadata({})).toBe(0);
    expect(scSpendFromMetadata({ scSpend: 0 })).toBe(0);
    expect(scSpendFromMetadata({ scSpend: -5 })).toBe(0);
    expect(scSpendFromMetadata({ scSpend: 2.5 })).toBe(0);
    expect(scSpendFromMetadata({ scSpend: "10" })).toBe(0);
  });
});
