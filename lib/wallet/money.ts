/**
 * Every amount in the financial path is an integer number of kobo.
 * ₦1,000.00 === 100000 kobo. These helpers exist so "naira" only ever
 * touches display code (formatting for the UI/receipts) and never
 * arithmetic. If you find yourself writing `amount / 100` outside
 * `formatNaira`, stop — that's a bug waiting to happen with rounding.
 */

export function nairaToKobo(naira: number): number {
  if (!Number.isFinite(naira) || naira < 0) {
    throw new Error(`Invalid naira amount: ${naira}`);
  }
  // Round to the nearest kobo rather than truncating, and do the
  // multiplication in a way that avoids the classic 19.99 * 100 =
  // 1998.9999999998 float trap.
  return Math.round(naira * 100);
}

export function koboToNaira(kobo: number): number {
  assertValidKobo(kobo);
  return kobo / 100;
}

export function formatNaira(kobo: number): string {
  assertValidKobo(kobo);
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    currencyDisplay: "symbol",
  }).format(kobo / 100);
}

export function assertValidKobo(kobo: number): void {
  if (!Number.isInteger(kobo)) {
    throw new Error(`Kobo amount must be an integer, got ${kobo}`);
  }
  if (kobo < 0) {
    throw new Error(`Kobo amount must not be negative, got ${kobo}`);
  }
  if (!Number.isSafeInteger(kobo)) {
    throw new Error(`Kobo amount exceeds safe integer range: ${kobo}`);
  }
}

export function addKobo(...amounts: number[]): number {
  return amounts.reduce((sum, amt) => {
    assertValidKobo(amt);
    const next = sum + amt;
    if (!Number.isSafeInteger(next)) throw new Error("Kobo addition overflowed safe integer range");
    return next;
  }, 0);
}

export function subtractKobo(a: number, b: number): number {
  assertValidKobo(a);
  assertValidKobo(b);
  const result = a - b;
  if (result < 0) throw new Error("Kobo subtraction produced a negative amount");
  return result;
}

export function applyBpsMargin(baseKobo: number, marginBps: number): number {
  assertValidKobo(baseKobo);
  // Integer-only basis-point math: (base * (10000 + marginBps)) / 10000,
  // rounded — never `base * 1.0x` in floating point.
  return Math.round((baseKobo * (10000 + marginBps)) / 10000);
}
