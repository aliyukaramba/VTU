import { eq, and } from "drizzle-orm";
import { db, type DbTx } from "@/lib/db";
import { wallets } from "@/lib/db/schema";
import { postLedgerEntry, type LedgerEntryType } from "@/lib/ledger/service";
import { DuplicateReferenceError, WalletNotFoundError } from "./errors";

export type WalletOwnerType = "USER" | "BUSINESS";

export interface WalletSummary {
  id: string;
  ownerType: WalletOwnerType;
  ownerId: string;
  balanceKobo: number;
  reservedKobo: number;
  /** balanceKobo - reservedKobo would be wrong; reserved is already
   *  excluded from balanceKobo (see ledger/service.ts RESERVATION_HOLD).
   *  spendableKobo === balanceKobo, exposed separately for UI clarity. */
  spendableKobo: number;
}

function toSummary(row: typeof wallets.$inferSelect): WalletSummary {
  return {
    id: row.id,
    ownerType: row.ownerType,
    ownerId: row.ownerId,
    balanceKobo: row.balanceKobo,
    reservedKobo: row.reservedKobo,
    spendableKobo: row.balanceKobo,
  };
}

export async function getOrCreateWallet(
  ownerType: WalletOwnerType,
  ownerId: string
): Promise<WalletSummary> {
  const existing = await db.query.wallets.findFirst({
    where: and(eq(wallets.ownerType, ownerType), eq(wallets.ownerId, ownerId)),
  });
  if (existing) return toSummary(existing);

  // Race-safe: rely on the (ownerType, ownerId) unique index. If two
  // requests race to create the same wallet, the loser's insert throws
  // and we just re-read the winner's row.
  try {
    const [created] = await db.insert(wallets).values({ ownerType, ownerId }).returning();
    if (!created) throw new Error("Wallet creation returned no row");
    return toSummary(created);
  } catch (err) {
    const retry = await db.query.wallets.findFirst({
      where: and(eq(wallets.ownerType, ownerType), eq(wallets.ownerId, ownerId)),
    });
    if (retry) return toSummary(retry);
    throw err;
  }
}

export async function getWalletBalance(walletId: string): Promise<WalletSummary> {
  const row = await db.query.wallets.findFirst({ where: eq(wallets.id, walletId) });
  if (!row) throw new WalletNotFoundError("UNKNOWN", walletId);
  return toSummary(row);
}

interface LedgerCallParams {
  walletId: string;
  amountKobo: number;
  reference: string;
  description: string;
  relatedTransactionId?: string;
  metadata?: Record<string, unknown>;
}

/**
 * Wraps postLedgerEntry in its own db.transaction and translates the
 * unique-constraint failure on `reference` into DuplicateReferenceError
 * — the expected, safe outcome of an idempotent retry (e.g. a payment
 * webhook firing twice), not a 500.
 */
async function runLedgerCall(entryType: LedgerEntryType, params: LedgerCallParams) {
  try {
    return await db.transaction(async (tx: DbTx) => {
      return postLedgerEntry(tx, { entryType, ...params });
    });
  } catch (err) {
    if (isUniqueViolation(err, "wallet_ledger_reference_unique")) {
      throw new DuplicateReferenceError(params.reference);
    }
    throw err;
  }
}

function isUniqueViolation(err: unknown, constraintHint: string): boolean {
  const pgErr = err as { code?: string; constraint?: string; message?: string };
  return pgErr?.code === "23505" && (pgErr.constraint === constraintHint || pgErr.message?.includes(constraintHint) === true);
}

/** Credits a wallet after a verified, server-side-confirmed payment. */
export async function creditWalletFromDeposit(params: LedgerCallParams) {
  return runLedgerCall("DEPOSIT", params);
}

/** Debits a wallet for a purchase (data, airtime, electricity, cable). */
export async function debitWalletForPurchase(params: LedgerCallParams) {
  return runLedgerCall("DEBIT", params);
}

/** Credits a wallet as a refund for a failed/reconciled-as-not-fulfilled purchase. */
export async function creditWalletRefund(params: LedgerCallParams) {
  return runLedgerCall("REFUND", params);
}

/** Admin-initiated correction. `amountKobo` sign is chosen by the caller via `direction`. */
export async function adjustWallet(
  params: LedgerCallParams & { direction: "CREDIT" | "DEBIT" }
) {
  const { direction, ...rest } = params;
  return runLedgerCall(direction === "CREDIT" ? "ADJUSTMENT_CREDIT" : "ADJUSTMENT_DEBIT", rest);
}

/** Moves funds from spendable to reserved ahead of a Giveaway (spec §16). */
export async function reserveFunds(params: LedgerCallParams) {
  return runLedgerCall("RESERVATION_HOLD", params);
}

/** Releases some or all of a prior reservation back to spendable balance. */
export async function releaseReservation(params: LedgerCallParams) {
  return runLedgerCall("RESERVATION_RELEASE", params);
}

/**
 * Atomic transfer between two wallets (e.g. business team funding a
 * staff-linked sub-wallet, if that's ever supported). Both legs happen
 * inside one transaction — either both post or neither does.
 */
export async function transferBetweenWallets(params: {
  fromWalletId: string;
  toWalletId: string;
  amountKobo: number;
  reference: string;
  description: string;
}) {
  try {
    return await db.transaction(async (tx: DbTx) => {
      const out = await postLedgerEntry(tx, {
        walletId: params.fromWalletId,
        entryType: "TRANSFER_OUT",
        amountKobo: params.amountKobo,
        reference: `${params.reference}:out`,
        description: params.description,
      });
      const inn = await postLedgerEntry(tx, {
        walletId: params.toWalletId,
        entryType: "TRANSFER_IN",
        amountKobo: params.amountKobo,
        reference: `${params.reference}:in`,
        description: params.description,
      });
      return { out, in: inn };
    });
  } catch (err) {
    if (isUniqueViolation(err, "wallet_ledger_reference_unique")) {
      throw new DuplicateReferenceError(params.reference);
    }
    throw err;
  }
}
