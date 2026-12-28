import { eq } from "drizzle-orm";
import { db, type DbTx } from "@/lib/db";
import { scLedger, users } from "@/lib/db/schema";
import { getSettings } from "@/lib/settings/service";
import { postScEntry } from "@/lib/referrals/service";

const DAY_MS = 24 * 60 * 60 * 1000;
/** The welcome popup and its bonus start this long after signup... */
export const WELCOME_START_MS = 3 * DAY_MS;
/** ...and stop being offered after this long. */
export const WELCOME_END_MS = 14 * DAY_MS;

const claimReference = (userId: string) => `welcome-bonus:${userId}`;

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
export async function claimWelcomeBonus(userId: string): Promise<{ amountSc: number; alreadyClaimed: boolean }> {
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
    return { amountSc: bonusSc, alreadyClaimed: false };
  } catch (err) {
    if ((err as { code?: string }).code === "23505") return { amountSc: bonusSc, alreadyClaimed: true };
    throw err;
  }
}
