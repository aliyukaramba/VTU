import { eq } from "drizzle-orm";
import { db, type DbTx } from "@/lib/db";
import { giveaways, giveawayRecipients } from "@/lib/db/schema";
import { postLedgerEntry } from "@/lib/ledger/service";
import { toLocalFormat } from "@/lib/security/phone";
import type { GiveawayPlan } from "@/lib/giveaway/plan";
import { generateClientReference, generateProviderIdempotencyKey, ledgerReferenceForTransaction } from "@/lib/transactions/reference";
import { assertServiceAvailable, getSettings } from "@/lib/settings/service";

export class GiveawayLimitError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GiveawayLimitError";
  }
}

export interface CreateGiveawayInput {
  userId: string;
  businessId?: string;
  walletId: string;
  type: "DATA" | "AIRTIME";
  plan: GiveawayPlan; // from planGiveaway: who gets what, on which network, at what price
}

export interface CreateGiveawayResult {
  giveawayId: string;
  recipientCount: number;
  totalAmountKobo: number;
}

/**
 * Creates a Giveaway from a plan (plan.ts). The plan is the same one the review screen showed,
 * so what the person approved is what gets reserved and sent. Recipients the plan skipped
 * (unknown network, size not sold on their network, invalid number) are not stored.
 *
 * Everything below happens in ONE db.transaction: if the wallet has
 * insufficient funds, the RESERVATION_HOLD throws and NOTHING is
 * created — no orphaned giveaway row with no funding behind it.
 */
export async function createGiveaway(input: CreateGiveawayInput): Promise<CreateGiveawayResult> {
  const { sendable, totalAmountKobo } = input.plan;

  if (sendable.length === 0) {
    throw new Error("No recipients can receive this Giveaway. Check the numbers and the data size, then try again.");
  }
  if (!Number.isSafeInteger(totalAmountKobo) || totalAmountKobo <= 0) {
    throw new Error("Giveaway total is invalid");
  }

  // A Giveaway needs both the Giveaway feature and the underlying service.
  await assertServiceAvailable("GIVEAWAY");
  await assertServiceAvailable(input.type);

  const { limits } = await getSettings();
  if (sendable.length > limits.giveawayMaxRecipients) {
    throw new GiveawayLimitError(`A Giveaway can include at most ${limits.giveawayMaxRecipients} recipients. You have ${sendable.length}.`);
  }

  const giveawayId = await db.transaction(async (tx: DbTx) => {
    const [giveawayRow] = await tx
      .insert(giveaways)
      .values({
        userId: input.userId,
        businessId: input.businessId,
        type: input.type,
        network: null, // a multi-network Giveaway has no single network; see recipients
        serviceProductId: null,
        recipientCount: sendable.length,
        totalAmountKobo,
        status: "DRAFT",
      })
      .returning();

    if (!giveawayRow) throw new Error("Failed to create giveaway row");

    // If the wallet is short, postLedgerEntry throws InsufficientFundsError and the whole transaction rolls back,
    // so no DRAFT giveaway is left behind.
    const reservation = await postLedgerEntry(tx, {
      walletId: input.walletId,
      entryType: "RESERVATION_HOLD",
      amountKobo: totalAmountKobo,
      reference: ledgerReferenceForTransaction(giveawayRow.id, "reserve"),
      description: `Funds reserved for Giveaway (${sendable.length} recipients)`,
      relatedTransactionId: giveawayRow.id,
    });

    await tx
      .update(giveaways)
      .set({
        status: "FUNDS_RESERVED",
        reservedAmountKobo: totalAmountKobo,
        walletLedgerReservationId: reservation.id,
      })
      .where(eq(giveaways.id, giveawayRow.id));

    const recipientRows = sendable.map((recipient) => {
      const clientReference = generateClientReference("GVA");
      return {
        giveawayId: giveawayRow.id,
        phoneNumber: recipient.raw,
        normalizedPhoneNumber: recipient.normalized,
        network: recipient.network,
        serviceProductId: recipient.serviceProductId,
        amountKobo: recipient.amountKobo,
        status: "PENDING" as const,
        clientReference,
        idempotencyKey: generateProviderIdempotencyKey("giveaway", clientReference),
      };
    });

    await tx.insert(giveawayRecipients).values(recipientRows);

    return giveawayRow.id;
  });

  return { giveawayId, recipientCount: sendable.length, totalAmountKobo };
}

/** Local-format phone helper reused by the processing engine — kept here to avoid a circular import with create.ts. */
export function recipientLocalPhone(normalizedE164: string): string {
  return toLocalFormat(normalizedE164);
}
