import { and, eq, isNotNull, lte } from "drizzle-orm";
import { ulid } from "ulid";
import { db } from "@/lib/db";
import { notifications, profiles, pushTokens, transactions, users, walletLedger, wallets } from "@/lib/db/schema";
import { HttpError } from "@/lib/http/user-route";
import { recordAuditLog } from "@/lib/security/audit";

/** Days between the user's request and the account being removed. They can cancel in this time. */
export const DELETION_GRACE_DAYS = 30;

/**
 * Starts account deletion. The account stays active during the grace period so the user can sign in and cancel.
 * Refused while purchases are in progress. A wallet balance must be acknowledged, because it is forfeited on purge.
 */
export async function requestDeletion(userId: string, acknowledgedForfeit: boolean): Promise<Date> {
  const user = await db.query.users.findFirst({ where: eq(users.id, userId) });
  if (!user) throw new HttpError("We couldn't find your account. Please sign in again.", 401);
  if (user.deletionScheduledAt) throw new HttpError("Your account is already scheduled for deletion.", 409);

  const wallet = await db.query.wallets.findFirst({ where: and(eq(wallets.ownerType, "USER"), eq(wallets.ownerId, userId)) });
  if (wallet && wallet.reservedKobo > 0) {
    throw new HttpError("You have purchases still in progress. Wait for them to finish, then try again.", 422);
  }
  if (wallet && wallet.balanceKobo > 0 && !acknowledgedForfeit) {
    throw new HttpError("Your wallet still has a balance. Confirm that it will be lost when the account is deleted.", 422);
  }

  const scheduledAt = new Date(Date.now() + DELETION_GRACE_DAYS * 24 * 60 * 60 * 1000);
  await db.update(users).set({ deletionScheduledAt: scheduledAt, updatedAt: new Date() }).where(eq(users.id, userId));
  await recordAuditLog({
    actor: `USER:${userId}`,
    action: "ACCOUNT_DELETION_REQUESTED",
    entity: "user",
    entityId: userId,
    metadata: { scheduledAt: scheduledAt.toISOString(), balanceKobo: wallet?.balanceKobo ?? 0 },
  });
  return scheduledAt;
}

export async function cancelDeletion(userId: string): Promise<void> {
  const user = await db.query.users.findFirst({ where: eq(users.id, userId) });
  if (!user) throw new HttpError("We couldn't find your account. Please sign in again.", 401);
  if (!user.deletionScheduledAt) throw new HttpError("Your account isn't scheduled for deletion.", 409);

  await db.update(users).set({ deletionScheduledAt: null, updatedAt: new Date() }).where(eq(users.id, userId));
  await recordAuditLog({ actor: `USER:${userId}`, action: "ACCOUNT_DELETION_CANCELLED", entity: "user", entityId: userId, metadata: {} });
}

/**
 * Carries out deletions whose grace period has passed. Personal details are removed and the login is closed.
 * Transaction amounts, dates and references are kept for financial record-keeping; their metadata is cleared.
 * Returns how many accounts were removed.
 */
export async function purgeDueAccounts(limit = 25): Promise<number> {
  const due = await db.query.users.findMany({
    where: and(isNotNull(users.deletionScheduledAt), lte(users.deletionScheduledAt, new Date())),
    limit,
  });

  let purged = 0;
  for (const user of due) {
    const userId = user.id;
    await db.transaction(async (tx) => {
      const wallet = await tx.query.wallets.findFirst({ where: and(eq(wallets.ownerType, "USER"), eq(wallets.ownerId, userId)) });
      if (wallet && wallet.balanceKobo > 0) {
        await tx.insert(walletLedger).values({
          walletId: wallet.id,
          entryType: "DEBIT",
          amountKobo: wallet.balanceKobo,
          balanceBeforeKobo: wallet.balanceKobo,
          balanceAfterKobo: 0,
          reference: `ACCOUNT-DELETION-${ulid()}`,
          description: "Balance forfeited when the account was deleted",
        });
        await tx.update(wallets).set({ balanceKobo: 0, updatedAt: new Date() }).where(eq(wallets.id, wallet.id));
      }

      await tx.update(transactions).set({ metadata: null, updatedAt: new Date() }).where(eq(transactions.userId, userId));
      await tx.delete(notifications).where(eq(notifications.userId, userId));
      await tx.delete(pushTokens).where(eq(pushTokens.userId, userId));
      await tx.delete(profiles).where(eq(profiles.userId, userId));
      await tx.update(users).set({
        email: `deleted-${userId}@deleted.invalid`,
        phoneNumber: null,
        passwordHash: "deleted",
        transactionPinHash: null,
        twoFactorEnabled: false,
        twoFactorSecret: null,
        lastLoginIp: null,
        status: "DEACTIVATED",
        deletionScheduledAt: null,
        updatedAt: new Date(),
      }).where(eq(users.id, userId));
    });

    await recordAuditLog({ actor: "SYSTEM", action: "ACCOUNT_DELETED", entity: "user", entityId: userId, metadata: {} });
    purged += 1;
  }
  return purged;
}
