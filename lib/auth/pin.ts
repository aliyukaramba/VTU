import argon2 from "argon2";
import { env } from "@/lib/env";

/**
 * The transaction PIN (spec §34) guards sensitive in-app actions (large
 * funding, large Giveaways, withdrawals, security changes) and is
 * intentionally a *second* secret, independent of the login password.
 * PIN_HASH_PEPPER is a server-side-only secret mixed into every hash so
 * that a stolen database dump alone is not enough to brute-force short
 * numeric PINs offline.
 */
const PIN_OPTIONS: argon2.Options = {
  type: argon2.argon2id,
  memoryCost: 19456,
  timeCost: 3,
  parallelism: 1,
};

function withPepper(pin: string): string {
  return `${pin}:${env.PIN_HASH_PEPPER}`;
}

export async function hashTransactionPin(pin: string): Promise<string> {
  assertPinFormat(pin);
  return argon2.hash(withPepper(pin), PIN_OPTIONS);
}

export async function verifyTransactionPin(hash: string, pin: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, withPepper(pin));
  } catch {
    return false;
  }
}

function assertPinFormat(pin: string): void {
  if (!/^\d{4,6}$/.test(pin)) {
    throw new Error("Transaction PIN must be 4–6 digits");
  }
  if (/^(\d)\1+$/.test(pin)) {
    throw new Error("Transaction PIN is too weak (repeated digit)");
  }
  const ascending = "0123456789";
  const descending = "9876543210";
  if (ascending.includes(pin) || descending.includes(pin)) {
    throw new Error("Transaction PIN is too weak (sequential digits)");
  }
}
