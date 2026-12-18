/**
 * Pure referral and SC rules. No database access here, so these are
 * unit-tested directly. The DB-touching code lives in ./service.ts.
 */

/** 1 SC = ₦1 = 100 kobo. */
export const KOBO_PER_SC = 100;

/** The referee's first purchase must cost at least this much before the referrer earns SC: ₦350. */
export const MIN_REFERRAL_PURCHASE_KOBO = 35_000;

/** No 0/O or 1/I, so codes can be read aloud or typed from a screenshot. */
export const REFERRAL_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const REFERRAL_CODE_LENGTH = 8;

/** Builds a code from `randomIndex(n)`, which must return an integer in [0, n). */
export function makeReferralCode(randomIndex: (n: number) => number): string {
  let code = "";
  for (let i = 0; i < REFERRAL_CODE_LENGTH; i++) {
    code += REFERRAL_CODE_ALPHABET[randomIndex(REFERRAL_CODE_ALPHABET.length)];
  }
  return code;
}

export function normalizeReferralCode(raw: string): string {
  return raw.trim().toUpperCase();
}

export function isWellFormedReferralCode(code: string): boolean {
  return new RegExp(`^[${REFERRAL_CODE_ALPHABET}]{${REFERRAL_CODE_LENGTH}}$`).test(code);
}

/**
 * Splits a purchase between SC and naira. SC is whole coins, so the SC
 * portion can't exceed the price in whole naira. Throws rather than
 * clamping: asking for more SC than the user has (or than the price)
 * is a request error, and should be shown to them, not quietly reduced.
 */
export function splitPurchase(
  priceKobo: number,
  scRequested: number,
  scBalance: number
): { scSpend: number; nairaKobo: number } {
  for (const [name, value] of [
    ["priceKobo", priceKobo],
    ["scRequested", scRequested],
    ["scBalance", scBalance],
  ] as const) {
    if (!Number.isInteger(value) || value < 0) {
      throw new RangeError(`${name} must be a non-negative whole number`);
    }
  }
  if (scRequested > scBalance) {
    throw new RangeError(`You have ${scBalance} SC, but this purchase uses ${scRequested}`);
  }
  if (scRequested * KOBO_PER_SC > priceKobo) {
    throw new RangeError(`SC can't be more than the purchase price (${Math.floor(priceKobo / KOBO_PER_SC)} SC)`);
  }
  return { scSpend: scRequested, nairaKobo: priceKobo - scRequested * KOBO_PER_SC };
}

export interface ReferralSettings {
  enabled: boolean;
  rewardSc: number;
  maxRewardsPerReferrer: number;
}

/** How many SC this referral should pay out now (0 if the program is off or the referrer is at their cap). */
export function rewardFor(settings: ReferralSettings, referrerRewardedCount: number): number {
  if (!settings.enabled) return 0;
  if (settings.rewardSc <= 0) return 0;
  if (referrerRewardedCount >= settings.maxRewardsPerReferrer) return 0;
  return settings.rewardSc;
}

/**
 * Cash the business actually receives for a purchase. The SC part of the
 * price brings in no money, so it's excluded.
 */
export function cashRevenueKobo(amountKobo: number, scSpend: number): number {
  return amountKobo - scSpend * KOBO_PER_SC;
}

/**
 * Reads the SC spent on a purchase from its transaction metadata.
 * Anything missing or malformed counts as zero: a purchase that predates
 * SC spending has no SC leg to refund.
 */
export function scSpendFromMetadata(metadata: unknown): number {
  const value = (metadata as { scSpend?: unknown } | null | undefined)?.scSpend;
  return typeof value === "number" && Number.isInteger(value) && value > 0 ? value : 0;
}
