import { eq, sql } from "drizzle-orm";
import type { DbTx } from "@/lib/db";
import { wallets, walletLedger } from "@/lib/db/schema";
import { InsufficientFundsError, WalletFrozenError, WalletNotFoundError } from "@/lib/wallet/errors";
import { addKobo, assertValidKobo, subtractKobo } from "@/lib/wallet/money";

export type LedgerEntryType =
  | "DEPOSIT"
  | "DEBIT"
  | "REFUND"
  | "ADJUSTMENT_CREDIT"
  | "ADJUSTMENT_DEBIT"
  | "RESERVATION_HOLD"
  | "RESERVATION_RELEASE"
  | "TRANSFER_IN"
  | "TRANSFER_OUT"
  | "BONUS";

/** Entry types that increase `balanceKobo`. Everything else decreases it. */
const CREDIT_TYPES = new Set<LedgerEntryType>([
  "DEPOSIT",
  "REFUND",
  "ADJUSTMENT_CREDIT",
  "TRANSFER_IN",
  "BONUS",
  "RESERVATION_RELEASE", // moves kobo from `reserved` back to spendable — see postLedgerEntry
]);

export interface PostLedgerEntryInput {
  walletId: string;
  entryType: LedgerEntryType;
  amountKobo: number;
  reference: string; // must be globally unique — this is the idempotency key for this ledger write
  description: string;
  relatedTransactionId?: string;
  metadata?: Record<string, unknown>;
}

export interface LedgerEntryResult {
  id: string;
  balanceBeforeKobo: number;
  balanceAfterKobo: number;
}

/**
 * The single choke point for every wallet balance change in the system.
 * MUST be called with a `tx` that is already inside a `db.transaction`
 * block — it issues a `SELECT ... FOR UPDATE` on the wallet row, so the
 * caller's transaction is what makes that lock meaningful. Calling this
 * outside a transaction will throw (drizzle refuses `.for("update")`
 * outside a tx context on most drivers) rather than silently skipping
 * the lock.
 *
 * RESERVATION_HOLD moves kobo from `balanceKobo` into `reservedKobo`
 * (used to fund a Giveaway while it's mid-flight) without changing net
 * worth. RESERVATION_RELEASE moves it back. Both still produce a ledger
 * row for full auditability of *why* the spendable balance moved.
 */
export async function postLedgerEntry(
  tx: DbTx,
  input: PostLedgerEntryInput
): Promise<LedgerEntryResult> {
  assertValidKobo(input.amountKobo);
  if (input.amountKobo === 0) {
    throw new Error("Ledger entries must have a non-zero amount");
  }

  const [wallet] = await tx
    .select()
    .from(wallets)
    .where(eq(wallets.id, input.walletId))
    .for("update");

  if (!wallet) {
    throw new WalletNotFoundError("UNKNOWN", input.walletId);
  }
  if (wallet.isFrozen) {
    throw new WalletFrozenError(wallet.id);
  }

  const balanceBeforeKobo = wallet.balanceKobo;
  const reservedBeforeKobo = wallet.reservedKobo;
  let balanceAfterKobo = balanceBeforeKobo;
  let reservedAfterKobo = reservedBeforeKobo;

  switch (input.entryType) {
    case "RESERVATION_HOLD":
      balanceAfterKobo = subtractKobo(balanceBeforeKobo, input.amountKobo); // throws if insufficient
      reservedAfterKobo = addKobo(reservedBeforeKobo, input.amountKobo);
      break;
    case "RESERVATION_RELEASE":
      // Releasing more than is reserved is a programming error upstream
      // (e.g. Giveaway refund logic double-counting), not a user-facing
      // insufficient-funds case — fail loudly.
      if (input.amountKobo > reservedBeforeKobo) {
        throw new Error(
          `Cannot release ${input.amountKobo} kobo — only ${reservedBeforeKobo} kobo reserved on wallet ${wallet.id}`
        );
      }
      reservedAfterKobo = subtractKobo(reservedBeforeKobo, input.amountKobo);
      balanceAfterKobo = addKobo(balanceBeforeKobo, input.amountKobo);
      break;
    default:
      if (CREDIT_TYPES.has(input.entryType)) {
        balanceAfterKobo = addKobo(balanceBeforeKobo, input.amountKobo);
      } else {
        if (input.amountKobo > balanceBeforeKobo) {
          throw new InsufficientFundsError(wallet.id, input.amountKobo, balanceBeforeKobo);
        }
        balanceAfterKobo = subtractKobo(balanceBeforeKobo, input.amountKobo);
      }
  }

  const [entry] = await tx
    .insert(walletLedger)
    .values({
      walletId: wallet.id,
      entryType: input.entryType,
      status: "POSTED",
      amountKobo: input.amountKobo,
      balanceBeforeKobo,
      balanceAfterKobo,
      reference: input.reference,
      relatedTransactionId: input.relatedTransactionId,
      description: input.description,
      metadata: input.metadata,
    })
    .returning();

  await tx
    .update(wallets)
    .set({
      balanceKobo: balanceAfterKobo,
      reservedKobo: reservedAfterKobo,
      updatedAt: new Date(),
    })
    .where(eq(wallets.id, wallet.id));

  if (!entry) {
    throw new Error("Failed to insert ledger entry");
  }

  return { id: entry.id, balanceBeforeKobo, balanceAfterKobo };
}

/**
 * Writes a compensating entry that reverses a prior POSTED entry,
 * rather than mutating or deleting it. Used for e.g. "we credited a
 * webhook twice, claw one back" corrections initiated by an admin.
 */
export async function reverseLedgerEntry(
  tx: DbTx,
  originalEntryId: string,
  reference: string,
  reason: string
): Promise<LedgerEntryResult> {
  const [original] = await tx.select().from(walletLedger).where(eq(walletLedger.id, originalEntryId));
  if (!original) {
    throw new Error(`Ledger entry ${originalEntryId} not found`);
  }
  if (original.status !== "POSTED") {
    throw new Error(`Ledger entry ${originalEntryId} is not in POSTED state and cannot be reversed`);
  }

  const inverseType: LedgerEntryType = CREDIT_TYPES.has(original.entryType as LedgerEntryType)
    ? "ADJUSTMENT_DEBIT"
    : "ADJUSTMENT_CREDIT";

  const result = await postLedgerEntry(tx, {
    walletId: original.walletId,
    entryType: inverseType,
    amountKobo: original.amountKobo,
    reference,
    description: `Reversal of ${original.reference}: ${reason}`,
    metadata: { reversalOf: original.id, reason },
  });

  await tx
    .update(walletLedger)
    .set({ status: "REVERSED" })
    .where(eq(walletLedger.id, original.id));

  return result;
}
