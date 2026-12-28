import { eq } from "drizzle-orm";
import { db, type DbTx } from "@/lib/db";
import { scLedger, users } from "@/lib/db/schema";
import { getSettings } from "@/lib/settings/service";
import { postScEntry } from "@/lib/referrals/service";

/** The welcome popup and its bonus are only offered to accounts created this recently. */
export const WELCOME_WINDOW_MS = 14 * 24 * 60 * 60 * 1000;

const claimReference = (userId: string) => `welcome-bonus:${userId}`;

export class WelcomeBonusUnavailableError extends Error {
  constructor() {
    super("The welcome bonus isn't available on this account.");
    this.name = "WelcomeBonusUnavailableError";
  }
}

async function isRecentAccount(userId: string): Promise<boolean> {
  const user = await db.query.users.findFirst({ where: eq(users.id, userId), columns: { createdAt: true } });
  return !!user && Date.now() - new Date(user.createdAt).getTime() < WELCOME_WINDOW_MS;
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
 * it's off, the account is too old, or the bonus was already claimed.
 */
export async function getWelcomeStatus(userId: string) {
  const { popupEnabled, popupTitle, popupMessage, bonusEnabled, bonusSc } = (await getSettings()).welcome;
  const offerBonus = bonusEnabled && bonusSc > 0;

  if (!popupEnabled || !(await isRecentAccount(userId))) return { id: userId, popup: null };
  if (offerBonus && (await hasClaimed(userId))) return { id: userId, popup: null };

  return {
    id: userId,
    popup: {
      title: popupTitle,
      message: popupMessage,
      bonus: offerBonus ? { amountSc: bonusSc } : null,
    },
  };
}

/**
 * Pays the welcome bonus into the SC wallet, once per account. Clicking twice,
 * or from two devices, can't pay twice: the reference is unique.
 */
export async function claimWelcomeBonus(userId: string): Promise<{ amountSc: number; alreadyClaimed: boolean }> {
  const { bonusEnabled, bonusSc } = (await getSettings()).welcome;
  if (!bonusEnabled || bonusSc <= 0) throw new WelcomeBonusUnavailableError();
  if (!(await isRecentAccount(userId))) throw new WelcomeBonusUnavailableError();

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
