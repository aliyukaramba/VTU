import { and, countDistinct, eq, gte, ne, sql } from "drizzle-orm";
import { db, type DbTx } from "@/lib/db";
import { auditLogs, scLedger, users } from "@/lib/db/schema";
import { getSettings } from "@/lib/settings/service";
import { postScEntry } from "@/lib/referrals/service";
import { logRiskEvent } from "@/lib/risk/velocity";
import { recordAuditLog } from "@/lib/security/audit";

const DAY_MS = 24 * 60 * 60 * 1000;
/** The welcome popup and its bonus start this long after signup... */
export const WELCOME_START_MS = 3 * DAY_MS;
/** ...and stop being offered after this long. */
export const WELCOME_END_MS = 14 * DAY_MS;

const claimReference = (userId: string) => `welcome-bonus:${userId}`;
const CLAIM_ACTION = "WELCOME_BONUS_CLAIMED";
const CLUSTER_WINDOW_MS = 7 * DAY_MS;
const DEVICE_WINDOW_MS = 30 * DAY_MS;
/**
 * Other accounts that claimed from the same IP before this one is flagged.
 * Mobile carriers share IPs, so a flag means "look at this", not "fraud".
 */
const CLUSTER_OTHER_ACCOUNTS = 2;

export class WelcomeBonusUnavailableError extends Error {
  constructor(message = "The welcome bonus isn't available on this account.") {
    super(message);
    this.name = "WelcomeBonusUnavailableError";
  }
}

/** Whether the account is in the popup's time window, and whether its email is verified. */
async function loadWelcomeUser(userId: string): Promise<{ inWindow: boolean; emailVerified: boolean }> {
  const user = await db.query.users.findFirst({
    where: eq(users.id, userId),
    columns: { createdAt: true, emailVerifiedAt: true },
  });
  if (!user) return { inWindow: false, emailVerified: false };
  const age = Date.now() - new Date(user.createdAt).getTime();
  return { inWindow: age >= WELCOME_START_MS && age < WELCOME_END_MS, emailVerified: !!user.emailVerifiedAt };
}

async function hasClaimed(userId: string): Promise<boolean> {
  const [row] = await db
    .select({ id: scLedger.id })
    .from(scLedger)
    .where(eq(scLedger.reference, claimReference(userId)))
    .limit(1);
  return !!row;
}

/**
 * What the welcome popup should show this account right now. Null means no popup:
 * it's off, the account is outside the window, or the bonus was already claimed.
 * `canClaim` is false until the email address is verified.
 */
export async function getWelcomeStatus(userId: string) {
  const { popupEnabled, popupTitle, popupMessage, bonusEnabled, bonusSc } = (await getSettings()).welcome;
  const offerBonus = bonusEnabled && bonusSc > 0;
  const { inWindow, emailVerified } = await loadWelcomeUser(userId);

  if (!popupEnabled || !inWindow) return { id: userId, popup: null };
  if (offerBonus && (await hasClaimed(userId))) return { id: userId, popup: null };

  return {
    id: userId,
    popup: {
      title: popupTitle,
      message: popupMessage,
      bonus: offerBonus ? { amountSc: bonusSc, canClaim: emailVerified } : null,
    },
  };
}

/**
 * Pays the welcome bonus into the SC wallet, once per account, and only after the email is verified.
 * Clicking twice, or from two devices, can't pay twice: the reference is unique.
 */
export async function claimWelcomeBonus(
  userId: string,
  client: { ip?: string; deviceId?: string } = {}
): Promise<{ amountSc: number; alreadyClaimed: boolean }> {
  const { bonusEnabled, bonusSc } = (await getSettings()).welcome;
  if (!bonusEnabled || bonusSc <= 0) throw new WelcomeBonusUnavailableError();

  const { inWindow, emailVerified } = await loadWelcomeUser(userId);
  if (!inWindow) throw new WelcomeBonusUnavailableError();
  if (!emailVerified) throw new WelcomeBonusUnavailableError("Verify your email address to claim your welcome bonus.");

  try {
    await db.transaction((tx: DbTx) =>
      postScEntry(tx, {
        userId,
        entryType: "WELCOME_BONUS",
        direction: "CREDIT",
        amountSc: bonusSc,
        reference: claimReference(userId),
        description: "Welcome bonus",
      })
    );
  } catch (err) {
    if ((err as { code?: string }).code === "23505") return { amountSc: bonusSc, alreadyClaimed: true };
    throw err;
  }

  await recordAuditLog({
    actor: `USER:${userId}`,
    action: CLAIM_ACTION,
    entity: "user",
    entityId: userId,
    ipAddress: client.ip,
    metadata: { amountSc: bonusSc, deviceId: client.deviceId ?? null },
  });
  // Flagging is best effort: a failed check must never undo or block a valid claim.
  await flagClusters(userId, client).catch((err) => console.error("[welcome] cluster check failed", err));
  return { amountSc: bonusSc, alreadyClaimed: false };
}

/** Logs risk events when other accounts have claimed the welcome bonus from the same IP or device. */
async function flagClusters(userId: string, client: { ip?: string; deviceId?: string }): Promise<void> {
  await flagIpCluster(userId, client.ip);
  await flagDeviceCluster(userId, client.deviceId);
}

async function flagDeviceCluster(userId: string, deviceId: string | undefined): Promise<void> {
  if (!deviceId) return;
  const since = new Date(Date.now() - DEVICE_WINDOW_MS);
  const [row] = await db
    .select({ others: countDistinct(auditLogs.entityId) })
    .from(auditLogs)
    .where(
      and(
        eq(auditLogs.action, CLAIM_ACTION),
        sql`${auditLogs.metadata}->>'deviceId' = ${deviceId}`,
        ne(auditLogs.entityId, userId),
        gte(auditLogs.createdAt, since)
      )
    );
  const others = Number(row?.others ?? 0);
  if (others >= 1) {
    await logRiskEvent(userId, "WELCOME_BONUS_DEVICE_CLUSTER", "MEDIUM", {
      deviceId,
      otherAccountsClaimedFromDevice: others,
      windowDays: 30,
    });
  }
}

async function flagIpCluster(userId: string, ip: string | undefined): Promise<void> {
  if (!ip || ip === "unknown") return;
  const since = new Date(Date.now() - CLUSTER_WINDOW_MS);
  const [row] = await db
    .select({ others: countDistinct(auditLogs.entityId) })
    .from(auditLogs)
    .where(
      and(
        eq(auditLogs.action, CLAIM_ACTION),
        eq(auditLogs.ipAddress, ip),
        ne(auditLogs.entityId, userId),
        gte(auditLogs.createdAt, since)
      )
    );
  const others = Number(row?.others ?? 0);
  if (others >= CLUSTER_OTHER_ACCOUNTS) {
    await logRiskEvent(userId, "WELCOME_BONUS_IP_CLUSTER", "MEDIUM", {
      ipAddress: ip,
      otherAccountsClaimedFromIp: others,
      windowDays: 7,
    });
  }
}
