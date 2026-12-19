import { eq } from "drizzle-orm";
import { db, type DbTx } from "@/lib/db";
import { giveaways, giveawayRecipients } from "@/lib/db/schema";
import { postLedgerEntry } from "@/lib/ledger/service";
import { parseAndDedupeRecipients, toLocalFormat } from "@/lib/security/phone";
import { generateClientReference, generateProviderIdempotencyKey, ledgerReferenceForTransaction } from "@/lib/transactions/reference";
import { InsufficientFundsError } from "@/lib/wallet/errors";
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
  network: "MTN" | "GLO" | "AIRTEL" | "9MOBILE";
  serviceProductId?: string; // required for DATA, ignored for AIRTIME
  amountPerRecipientKobo: number;
  rawRecipientInput: string;
}

export interface CreateGiveawayResult {
  giveawayId: string;
  recipientCount: number;
  totalAmountKobo: number;
}

/**
 * Re-parses the recipient input server-side rather than trusting a
 * client-supplied recipient list from the preview step (spec §65-style
 * discipline: never trust client-computed totals) — the preview
 * (preview.ts) is advisory for the UI; this is what actually runs.
 *
 * Everything below happens in ONE db.transaction: if the wallet has
 * insufficient funds, the RESERVATION_HOLD throws and NOTHING is
 * created — no orphaned giveaway row with no funding behind it.
 */
export async function createGiveaway(input: CreateGiveawayInput): Promise<CreateGiveawayResult> {
  if (input.type === "DATA" && !input.serviceProductId) {
    throw new Error("serviceProductId is required for a DATA giveaway");
  }
  if (input.amountPerRecipientKobo <= 0) {
    throw new Error("Amount per recipient must be greater than zero");
  }

  // A Giveaway needs both the Giveaway feature and the underlying service.
  await assertServiceAvailable("GIVEAWAY");
  await assertServiceAvailable(input.type);

  const { valid } = parseAndDedupeRecipients(input.rawRecipientInput);
  if (valid.length === 0) {
    throw new Error("No valid recipients found in the provided input");
  }
  const { limits } = await getSettings();
  if (valid.length > limits.giveawayMaxRecipients) {
    throw new GiveawayLimitError(`A Giveaway can include at most ${limits.giveawayMaxRecipients} recipients. You have ${valid.length}.`);
  }

  const totalAmountKobo = input.amountPerRecipientKobo * valid.length;
  if (!Number.isSafeInteger(totalAmountKobo)) {
    throw new Error("Giveaway total exceeds the safe integer range");
  }

  const giveawayId = await db.transaction(async (tx: DbTx) => {
    const [giveawayRow] = await tx
      .insert(giveaways)
      .values({
        userId: input.userId,
        businessId: input.businessId,
        type: input.type,
        network: input.network,
        serviceProductId: input.serviceProductId,
        recipientCount: valid.length,
        totalAmountKobo,
        status: "DRAFT",
      })
      .returning();

    if (!giveawayRow) throw new Error("Failed to create giveaway row");

    let reservation;
    try {
      reservation = await postLedgerEntry(tx, {
        walletId: input.walletId,
        entryType: "RESERVATION_HOLD",
        amountKobo: totalAmountKobo,
        reference: ledgerReferenceForTransaction(giveawayRow.id, "reserve"),
        description: `Funds reserved for Giveaway (${valid.length} recipients)`,
        relatedTransactionId: giveawayRow.id,
      });
    } catch (err) {
      // Let InsufficientFundsError propagate with the giveaway context
      // attached, but the whole transaction still rolls back — no
      // DRAFT giveaway is left behind with no reservation.
      if (err instanceof InsufficientFundsError) throw err;
      throw err;
    }

    await tx
      .update(giveaways)
      .set({
        status: "FUNDS_RESERVED",
        reservedAmountKobo: totalAmountKobo,
        walletLedgerReservationId: reservation.id,
      })
      .where(eq(giveaways.id, giveawayRow.id));

    const recipientRows = valid.map((recipient) => {
      const clientReference = generateClientReference("GVA");
      return {
        giveawayId: giveawayRow.id,
        phoneNumber: recipient.raw,
        normalizedPhoneNumber: recipient.normalized as string,
        amountKobo: input.amountPerRecipientKobo,
        status: "PENDING" as const,
        clientReference,
        idempotencyKey: generateProviderIdempotencyKey("giveaway", clientReference),
      };
    });

    await tx.insert(giveawayRecipients).values(recipientRows);

    return giveawayRow.id;
  });

  return { giveawayId, recipientCount: valid.length, totalAmountKobo };
}

/** Local-format phone helper reused by the processing engine — kept here to avoid a circular import with create.ts. */
export function recipientLocalPhone(normalizedE164: string): string {
  return toLocalFormat(normalizedE164);
}
