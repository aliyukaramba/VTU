import { and, eq, sql } from "drizzle-orm";
import { ulid } from "ulid";
import { db, type DbTx } from "@/lib/db";
import { users, walletWithdrawals } from "@/lib/db/schema";
import { postLedgerEntry } from "@/lib/ledger/service";
import { verifyTransactionPin } from "@/lib/auth/pin";
import { getSettings } from "@/lib/settings/service";
import { recordAuditLog } from "@/lib/security/audit";
import { notifyUser } from "@/lib/notifications/service";
import { formatNaira } from "@/lib/wallet/money";
import { checkRateLimit, peekRateCount } from "@/lib/rate-limit/limiter";

export type WithdrawalErrorCode =
  | "DISABLED"
  | "PIN_NOT_SET"
  | "PIN_REQUIRED"
  | "PIN_INCORRECT"
  | "PIN_LOCKED"
  | "AMOUNT_OUT_OF_RANGE"
  | "INVALID_DESTINATION"
  | "TOO_MANY_PENDING"
  | "NOT_PENDING"
  | "SAME_PERSON";

export class WithdrawalError extends Error {
  constructor(public readonly code: WithdrawalErrorCode, message: string) {
    super(message);
    this.name = "WithdrawalError";
  }
}

const MAX_PENDING_PER_USER = 3;
const MAX_WRONG_PINS = 5;

export interface RequestWithdrawalInput {
  userId: string;
  walletId: string;
  amountKobo: number;
  bankCode: string;
  accountNumber: string;
  pin?: string;
}

/**
 * The wallet is debited at REQUEST time, not at payout time. That keeps
 * the ledger true to reality (the customer no longer has that money to
 * spend twice while an admin is processing it) and means a failed or
 * rejected payout is a visible compensating REFUND entry, never a
 * silent balance edit. See rejectWithdrawal.
 *
 * Money leaving the platform requires a transaction PIN. A user with
 * no PIN set is told to set one first rather than being let through.
 */
export async function requestWithdrawal(input: RequestWithdrawalInput): Promise<{ withdrawalId: string }> {
  const { limits } = await getSettings();
  if (!limits.withdrawalsEnabled) {
    throw new WithdrawalError("DISABLED", "Withdrawals aren't available right now.");
  }
  if (input.amountKobo < limits.minWithdrawalKobo || input.amountKobo > limits.maxWithdrawalKobo) {
    throw new WithdrawalError(
      "AMOUNT_OUT_OF_RANGE",
      `Withdrawals must be between ${formatNaira(limits.minWithdrawalKobo)} and ${formatNaira(limits.maxWithdrawalKobo)}.`
    );
  }
  if (!/^\d{10}$/.test(input.accountNumber) || !/^\d{3,6}$/.test(input.bankCode)) {
    throw new WithdrawalError("INVALID_DESTINATION", "Enter a valid 10-digit account number and bank code.");
  }

  const user = await db.query.users.findFirst({ where: eq(users.id, input.userId) });
  if (!user?.transactionPinHash) {
    throw new WithdrawalError("PIN_NOT_SET", "Set a transaction PIN in Settings before you can withdraw.");
  }
  // Wrong PINs are counted per user. After the limit, withdrawals pause for the rest of the day, so a
  // stolen session can't keep guessing the PIN.
  const pinFailKey = `withdraw-pin-fail:${input.userId}`;
  if ((await peekRateCount(pinFailKey)) >= MAX_WRONG_PINS) {
    throw new WithdrawalError("PIN_LOCKED", "Withdrawals are paused after too many wrong PINs. Try again tomorrow or contact support.");
  }
  if (!input.pin) throw new WithdrawalError("PIN_REQUIRED", "Enter your transaction PIN to confirm.");
  if (!(await verifyTransactionPin(user.transactionPinHash, input.pin))) {
    const fails = await checkRateLimit(pinFailKey, MAX_WRONG_PINS, 24 * 60 * 60);
    if (fails.remaining === 0) {
      await notifyUser(
        input.userId,
        "Withdrawals paused",
        "Too many wrong transaction PINs. Withdrawals are paused for 24 hours. Contact support if this wasn't you."
      );
    }
    throw new WithdrawalError("PIN_INCORRECT", "Incorrect transaction PIN.");
  }

  const [pending] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(walletWithdrawals)
    .where(and(eq(walletWithdrawals.walletId, input.walletId), eq(walletWithdrawals.status, "PENDING")));
  if ((pending?.count ?? 0) >= MAX_PENDING_PER_USER) {
    throw new WithdrawalError("TOO_MANY_PENDING", "You already have pending withdrawals. Wait for them to be processed.");
  }

  const withdrawalId = await db.transaction(async (tx: DbTx) => {
    const [row] = await tx
      .insert(walletWithdrawals)
      .values({
        walletId: input.walletId,
        amountKobo: input.amountKobo,
        destinationBankCode: input.bankCode,
        destinationAccountNumber: input.accountNumber,
        reference: `WD-${ulid()}`,
        status: "PENDING",
      })
      .returning();
    if (!row) throw new Error("Failed to create withdrawal");

    // Throws InsufficientFundsError (rolling everything back) if the balance can't cover it.
    const ledger = await postLedgerEntry(tx, {
      walletId: input.walletId,
      entryType: "DEBIT",
      amountKobo: input.amountKobo,
      reference: `withdrawal-${row.id}-debit`,
      description: "Withdrawal requested",
      relatedTransactionId: row.id,
    });
    await tx.update(walletWithdrawals).set({ ledgerEntryId: ledger.id }).where(eq(walletWithdrawals.id, row.id));
    return row.id;
  });

  await recordAuditLog({
    actor: `USER:${input.userId}`,
    action: "WITHDRAWAL_REQUESTED",
    entity: "withdrawal",
    entityId: withdrawalId,
    metadata: { amountKobo: input.amountKobo }, // deliberately no account number in the audit log
  });
  return { withdrawalId };
}

async function loadPending(withdrawalId: string) {
  const row = await db.query.walletWithdrawals.findFirst({ where: eq(walletWithdrawals.id, withdrawalId) });
  if (!row) throw new WithdrawalError("NOT_PENDING", "Withdrawal not found.");
  return row;
}

async function ownerUserIdOfWallet(walletId: string): Promise<string | null> {
  const { wallets } = await import("@/lib/db/schema");
  const w = await db.query.wallets.findFirst({ where: eq(wallets.id, walletId) });
  return w?.ownerType === "USER" ? w.ownerId : null;
}

/** An admin cannot process their own withdrawal — one person must never both request and approve a payout. */
async function assertNotSelf(walletId: string, adminUserId: string) {
  if ((await ownerUserIdOfWallet(walletId)) === adminUserId) {
    throw new WithdrawalError("SAME_PERSON", "You can't process your own withdrawal. Another admin must do it.");
  }
}

export async function markWithdrawalPaid(withdrawalId: string, adminUserId: string, payoutReference: string): Promise<void> {
  const row = await loadPending(withdrawalId);
  await assertNotSelf(row.walletId, adminUserId);

  // Conditional update is the guard against two admins processing the
  // same request: only one UPDATE can match status = 'PENDING'.
  const [claimed] = await db
    .update(walletWithdrawals)
    .set({ status: "SUCCESS", payoutReference, processedByUserId: adminUserId, processedAt: new Date() })
    .where(and(eq(walletWithdrawals.id, withdrawalId), eq(walletWithdrawals.status, "PENDING")))
    .returning();
  if (!claimed) throw new WithdrawalError("NOT_PENDING", "This withdrawal has already been processed.");

  await recordAuditLog({
    actor: `ADMIN:${adminUserId}`,
    action: "WITHDRAWAL_PAID",
    entity: "withdrawal",
    entityId: withdrawalId,
    metadata: { payoutReference, amountKobo: claimed.amountKobo },
  });
  const owner = await ownerUserIdOfWallet(claimed.walletId);
  if (owner) await notifyUser(owner, "Withdrawal paid", `${formatNaira(claimed.amountKobo)} has been sent to your bank account.`);
}

export async function rejectWithdrawal(withdrawalId: string, adminUserId: string, reason: string): Promise<void> {
  const row = await loadPending(withdrawalId);
  await assertNotSelf(row.walletId, adminUserId);

  // Claim and refund in ONE transaction: if the refund can't be posted,
  // the claim rolls back and the request stays PENDING — a rejection can
  // never leave the customer's money taken but not returned.
  const claimed = await db.transaction(async (tx: DbTx) => {
    const [c] = await tx
      .update(walletWithdrawals)
      .set({ status: "REJECTED", rejectionReason: reason, processedByUserId: adminUserId, processedAt: new Date() })
      .where(and(eq(walletWithdrawals.id, withdrawalId), eq(walletWithdrawals.status, "PENDING")))
      .returning();
    if (!c) return null;

    await postLedgerEntry(tx, {
      walletId: c.walletId,
      entryType: "REFUND",
      amountKobo: c.amountKobo,
      reference: `withdrawal-${c.id}-refund`,
      description: `Withdrawal rejected: ${reason}`,
      relatedTransactionId: c.id,
    });
    return c;
  });
  if (!claimed) throw new WithdrawalError("NOT_PENDING", "This withdrawal has already been processed.");

  await recordAuditLog({
    actor: `ADMIN:${adminUserId}`,
    action: "WITHDRAWAL_REJECTED",
    entity: "withdrawal",
    entityId: withdrawalId,
    metadata: { reason, amountKobo: claimed.amountKobo },
  });
  const owner = await ownerUserIdOfWallet(claimed.walletId);
  if (owner) {
    await notifyUser(owner, "Withdrawal rejected — refunded", `${formatNaira(claimed.amountKobo)} was returned to your wallet. Reason: ${reason}`);
  }
}
