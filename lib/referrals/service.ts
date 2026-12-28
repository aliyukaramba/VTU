import { randomInt } from "node:crypto";
import { and, count, desc, eq, inArray, isNull } from "drizzle-orm";
import { db, type DbTx } from "@/lib/db";
import { referrals, scLedger, scWallets, transactions, users } from "@/lib/db/schema";
import { getSettings } from "@/lib/settings/service";
import { recordAuditLog } from "@/lib/security/audit";
import { notifyUser } from "@/lib/notifications/service";
import {
  makeReferralCode,
  normalizeReferralCode,
  rewardFor,
  isWellFormedReferralCode,
  MIN_REFERRAL_PURCHASE_KOBO,
} from "./rules";

export type ScEntryType = "REFERRAL_REWARD" | "WELCOME_BONUS" | "ADMIN_GRANT" | "ADMIN_REVOKE" | "SPEND" | "REFUND";

export class InsufficientScError extends Error {
  constructor(public readonly available: number, public readonly requested: number) {
    super(`Insufficient SC: have ${available}, need ${requested}`);
    this.name = "InsufficientScError";
  }
}

export class ScFrozenError extends Error {
  constructor() {
    super("SC spending is frozen on this account");
    this.name = "ScFrozenError";
  }
}

export class InvalidReferralCodeError extends Error {
  constructor() {
    super("That referral code isn't valid.");
    this.name = "InvalidReferralCodeError";
  }
}

function isUniqueViolation(err: unknown, constraintHint: string): boolean {
  const pgErr = err as { code?: string; constraint?: string; message?: string };
  return pgErr?.code === "23505" && (pgErr.constraint === constraintHint || pgErr.message?.includes(constraintHint) === true);
}

/**
 * Creates the user's SC wallet if needed and locks its row for the rest
 * of the surrounding DB transaction. Every SC balance change goes through
 * here so two concurrent spends can't both see the same balance.
 */
async function lockScWallet(tx: DbTx, userId: string) {
  await tx.insert(scWallets).values({ userId }).onConflictDoNothing({ target: scWallets.userId });
  const [row] = await tx.select().from(scWallets).where(eq(scWallets.userId, userId)).for("update");
  if (!row) throw new Error(`SC wallet missing for user ${userId} after upsert`);
  return row;
}

/**
 * The single choke point for SC balance changes. Must be called inside a
 * DB transaction (`tx`). Writes the ledger row and updates the cached
 * balance together, so they can't drift apart.
 *
 * Frozen accounts can't SPEND, but admins can still grant or revoke,
 * and referral rewards still land, so nothing is lost while frozen.
 */
export async function postScEntry(
  tx: DbTx,
  params: {
    userId: string;
    entryType: ScEntryType;
    direction: "CREDIT" | "DEBIT";
    amountSc: number;
    reference: string;
    description: string;
    relatedTransactionId?: string;
    metadata?: Record<string, unknown>;
  }
): Promise<{ balanceAfterSc: number }> {
  if (!Number.isInteger(params.amountSc) || params.amountSc <= 0) {
    throw new Error("SC amount must be a positive whole number");
  }

  const wallet = await lockScWallet(tx, params.userId);

  if (params.direction === "DEBIT") {
    if (params.entryType === "SPEND" && wallet.isFrozen) throw new ScFrozenError();
    if (params.amountSc > wallet.balanceSc) throw new InsufficientScError(wallet.balanceSc, params.amountSc);
  }

  const balanceAfterSc = params.direction === "CREDIT" ? wallet.balanceSc + params.amountSc : wallet.balanceSc - params.amountSc;

  await tx.insert(scLedger).values({
    scWalletId: wallet.id,
    entryType: params.entryType,
    direction: params.direction,
    amountSc: params.amountSc,
    balanceAfterSc,
    reference: params.reference,
    relatedTransactionId: params.relatedTransactionId,
    description: params.description,
    metadata: params.metadata,
  });

  await tx.update(scWallets).set({ balanceSc: balanceAfterSc, updatedAt: new Date() }).where(eq(scWallets.id, wallet.id));

  return { balanceAfterSc };
}

/**
 * Grants the welcome SC bonus to a brand-new account, when the admin has it switched on.
 * Runs once per user: the reference is unique, so a retry or a race can't pay twice.
 * Best effort at the call site: signup must not fail because of it.
 */
export async function grantWelcomeBonus(userId: string): Promise<void> {
  const { bonusEnabled, bonusSc } = (await getSettings()).welcome;
  if (!bonusEnabled || bonusSc <= 0) return;
  try {
    await db.transaction((tx: DbTx) =>
      postScEntry(tx, {
        userId,
        entryType: "WELCOME_BONUS",
        direction: "CREDIT",
        amountSc: bonusSc,
        reference: `welcome-bonus:${userId}`,
        description: "Welcome bonus",
      })
    );
  } catch (err) {
    if (isUniqueViolation(err, "sc_ledger_reference_unique")) return;
    throw err;
  }
}

/** Called inside the purchase's own DB transaction, next to the naira debit. */
export async function spendScForPurchase(
  tx: DbTx,
  params: { userId: string; transactionId: string; scSpend: number; description: string }
): Promise<void> {
  if (params.scSpend <= 0) return;
  await postScEntry(tx, {
    userId: params.userId,
    entryType: "SPEND",
    direction: "DEBIT",
    amountSc: params.scSpend,
    reference: `SC-${params.transactionId}-spend`,
    description: params.description,
    relatedTransactionId: params.transactionId,
  });
}

/**
 * Refunds the SC spent on a failed purchase. The reference
 * `SC-<txn>-refund` is shared by the engine and reconciliation paths, so a
 * refund that runs twice is recorded once.
 */
export async function refundScForTransaction(transactionId: string, userId: string, scSpend: number): Promise<void> {
  if (scSpend <= 0) return;
  try {
    await db.transaction(async (tx: DbTx) =>
      postScEntry(tx, {
        userId,
        entryType: "REFUND",
        direction: "CREDIT",
        amountSc: scSpend,
        reference: `SC-${transactionId}-refund`,
        description: "SC refund: purchase failed",
        relatedTransactionId: transactionId,
      })
    );
  } catch (err) {
    if (isUniqueViolation(err, "sc_ledger_reference_unique")) return; // already refunded
    throw err;
  }
}

export async function getScSummary(userId: string) {
  const wallet = await db.query.scWallets.findFirst({ where: eq(scWallets.userId, userId) });
  return {
    balanceSc: wallet?.balanceSc ?? 0,
    isFrozen: wallet?.isFrozen ?? false,
  };
}

/**
 * Pays the referrer once, on the referee's first successful purchase.
 * Idempotent: the referral row flips PENDING -> REWARDED in the same
 * transaction as the credit, so a second success never pays again.
 *
 * Never throws. A failure here must not turn a successful purchase into
 * an error. A failed reward stays PENDING and is retried on the next
 * successful purchase.
 */
export async function rewardReferrerOnFirstPurchase(refereeUserId: string, transactionId: string): Promise<void> {
  try {
    const referral = await db.query.referrals.findFirst({
      where: and(eq(referrals.refereeUserId, refereeUserId), eq(referrals.status, "PENDING")),
    });
    if (!referral) return;
    if (referral.referrerUserId === refereeUserId) return; // defensive; signup already forbids this

    // The reward waits for a real purchase: the first one of at least MIN_REFERRAL_PURCHASE_KOBO. A smaller
    // purchase leaves the referral PENDING, so the next purchase can still qualify.
    const purchase = await db.query.transactions.findFirst({
      where: eq(transactions.id, transactionId),
      columns: { amountKobo: true },
    });
    if (!purchase || purchase.amountKobo < MIN_REFERRAL_PURCHASE_KOBO) return;

    // Referral rewards are paid only to referees with a verified phone number. This makes farming rewards
    // with throwaway accounts costly. An unverified referee stays PENDING; the first qualifying purchase
    // after they verify pays the reward.
    const referee = await db.query.users.findFirst({
      where: eq(users.id, refereeUserId),
      columns: { phoneVerifiedAt: true },
    });
    if (!referee?.phoneVerifiedAt) return;

    const settings = await getSettings();
    const paid = await db.transaction(async (tx: DbTx) => {
      // Lock the referrer's SC wallet first so two referees paying out at
      // once can't both pass the per-referrer cap.
      await lockScWallet(tx, referral.referrerUserId);
      const [{ value: rewardedCount } = { value: 0 }] = await tx
        .select({ value: count() })
        .from(referrals)
        .where(and(eq(referrals.referrerUserId, referral.referrerUserId), eq(referrals.status, "REWARDED")));

      const rewardSc = rewardFor(settings.referrals, Number(rewardedCount));

      const [claimed] = await tx
        .update(referrals)
        .set({ status: "REWARDED", rewardSc, rewardedAt: new Date(), updatedAt: new Date() })
        .where(and(eq(referrals.id, referral.id), eq(referrals.status, "PENDING")))
        .returning({ id: referrals.id });
      if (!claimed) return 0; // another run got here first

      if (rewardSc > 0) {
        await postScEntry(tx, {
          userId: referral.referrerUserId,
          entryType: "REFERRAL_REWARD",
          direction: "CREDIT",
          amountSc: rewardSc,
          reference: `REF-${referral.id}`,
          description: "Referral reward",
          relatedTransactionId: transactionId,
          metadata: { refereeUserId, referralId: referral.id },
        });
      }
      return rewardSc;
    });

    if (paid > 0) {
      await notifyUser(
        referral.referrerUserId,
        "You earned SC",
        `A friend you referred made their first purchase. ${paid} SC has been added to your account.`,
        { referralId: referral.id }
      ).catch(() => {});
    }
  } catch (err) {
    console.error("[referrals] reward failed; will retry on the next successful purchase", { refereeUserId, transactionId, err });
  }
}

/** Looks up the user who owns a referral code. Returns their id, or throws InvalidReferralCodeError. */
export async function findReferrerIdByCode(rawCode: string): Promise<string> {
  const code = normalizeReferralCode(rawCode);
  if (!isWellFormedReferralCode(code)) throw new InvalidReferralCodeError();
  const referrer = await db.query.users.findFirst({ where: eq(users.referralCode, code) });
  if (!referrer) throw new InvalidReferralCodeError();
  return referrer.id;
}

/** Records who referred a new user. Called from signup, inside the same flow that created the user. */
export async function attachReferral(refereeUserId: string, referrerUserId: string): Promise<void> {
  if (refereeUserId === referrerUserId) throw new Error("A user can't refer themselves");
  await db
    .insert(referrals)
    .values({ referrerUserId, refereeUserId, status: "PENDING" })
    .onConflictDoNothing({ target: referrals.refereeUserId });
}

/** Returns the user's own referral code, creating one the first time it's asked for. */
export async function getOrCreateReferralCode(userId: string): Promise<string> {
  const existing = await db.query.users.findFirst({ where: eq(users.id, userId) });
  if (existing?.referralCode) return existing.referralCode;

  for (let attempt = 0; attempt < 5; attempt++) {
    const code = makeReferralCode((n) => randomInt(n));
    try {
      const [updated] = await db
        .update(users)
        .set({ referralCode: code })
        .where(and(eq(users.id, userId), isNull(users.referralCode)))
        .returning({ referralCode: users.referralCode });
      if (updated?.referralCode) return updated.referralCode;

      // Another request set it first. Use theirs.
      const again = await db.query.users.findFirst({ where: eq(users.id, userId) });
      if (again?.referralCode) return again.referralCode;
    } catch (err) {
      if (isUniqueViolation(err, "users_referral_code_unique")) continue; // rare collision: try a new code
      throw err;
    }
  }
  throw new Error("Couldn't generate a referral code. Please try again.");
}

export async function getReferralStats(userId: string) {
  const [[{ value: referredCount } = { value: 0 }], [{ value: rewardedCount } = { value: 0 }], rewardRows] = await Promise.all([
    db.select({ value: count() }).from(referrals).where(eq(referrals.referrerUserId, userId)),
    db
      .select({ value: count() })
      .from(referrals)
      .where(and(eq(referrals.referrerUserId, userId), eq(referrals.status, "REWARDED"))),
    db.select({ rewardSc: referrals.rewardSc }).from(referrals).where(eq(referrals.referrerUserId, userId)),
  ]);
  return {
    referredCount: Number(referredCount),
    rewardedCount: Number(rewardedCount),
    totalEarnedSc: rewardRows.reduce((sum, r) => sum + r.rewardSc, 0),
  };
}

/* ---------------- admin ---------------- */

export async function adminAdjustSc(params: {
  userId: string;
  direction: "CREDIT" | "DEBIT";
  amountSc: number;
  reason: string;
  adminUserId: string;
  idempotencyKey: string;
}) {
  const reference = `ADMIN-SC-${params.idempotencyKey}`;
  try {
    const result = await db.transaction(async (tx: DbTx) =>
      postScEntry(tx, {
        userId: params.userId,
        entryType: params.direction === "CREDIT" ? "ADMIN_GRANT" : "ADMIN_REVOKE",
        direction: params.direction,
        amountSc: params.amountSc,
        reference,
        description: `Admin ${params.direction.toLowerCase()}: ${params.reason}`,
        metadata: { adminUserId: params.adminUserId, reason: params.reason },
      })
    );
    await recordAuditLog({
      actor: `ADMIN:${params.adminUserId}`,
      action: params.direction === "CREDIT" ? "SC_GRANTED" : "SC_REVOKED",
      entity: "user",
      entityId: params.userId,
      metadata: { amountSc: params.amountSc, reason: params.reason, reference },
    });
    return result;
  } catch (err) {
    if (isUniqueViolation(err, "sc_ledger_reference_unique")) {
      return { balanceAfterSc: null, duplicate: true as const };
    }
    throw err;
  }
}

export async function adminSetScFrozen(params: { userId: string; frozen: boolean; reason: string; adminUserId: string }) {
  await db.transaction(async (tx: DbTx) => {
    await lockScWallet(tx, params.userId);
    await tx
      .update(scWallets)
      .set({ isFrozen: params.frozen, updatedAt: new Date() })
      .where(eq(scWallets.userId, params.userId));
  });
  await recordAuditLog({
    actor: `ADMIN:${params.adminUserId}`,
    action: params.frozen ? "SC_FROZEN" : "SC_UNFROZEN",
    entity: "user",
    entityId: params.userId,
    metadata: { reason: params.reason },
  });
}

export async function adminListReferrals(limit = 100) {
  const rows = await db
    .select({
      id: referrals.id,
      status: referrals.status,
      rewardSc: referrals.rewardSc,
      rewardedAt: referrals.rewardedAt,
      createdAt: referrals.createdAt,
      referrerUserId: referrals.referrerUserId,
      refereeUserId: referrals.refereeUserId,
    })
    .from(referrals)
    .orderBy(desc(referrals.createdAt))
    .limit(Math.min(Math.max(limit, 1), 500));

  const ids = [...new Set(rows.flatMap((r) => [r.referrerUserId, r.refereeUserId]))];
  const people = ids.length
    ? await db.select({ id: users.id, email: users.email }).from(users).where(inArray(users.id, ids))
    : [];
  const emailById = new Map(people.map((p) => [p.id, p.email]));

  return rows.map((r) => ({
    ...r,
    referrerEmail: emailById.get(r.referrerUserId) ?? null,
    refereeEmail: emailById.get(r.refereeUserId) ?? null,
  }));
}

