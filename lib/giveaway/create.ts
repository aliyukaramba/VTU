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
  idempotencyKey?: string; // from the Idempotency-Key header; a repeat returns the first Giveaway
}

/** The Giveaway already created for this Idempotency-Key, if any. */
export async function findGiveawayByIdempotencyKey(key: string): Promise<CreateGiveawayResult | null> {
  const row = await db.query.giveaways.findFirst({ where: eq(giveaways.idempotencyKey, key) });
  if (!row) return null;
  return { giveawayId: row.id, recipientCount: row.recipientCount, totalAmountKobo: row.totalAmountKobo };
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

  let giveawayId: string;
  try {
    giveawayId = await createRows(input, valid, totalAmountKobo);
  } catch (err) {
    // A concurrent request with the same key won the race. Its Giveaway is the one to return.
    const pgErr = err as { code?: string; constraint?: string };
    if (input.idempotencyKey && pgErr?.code === "23505" && pgErr.constraint?.includes("idempotency")) {
      const winner = await findGiveawayByIdempotencyKey(input.idempotencyKey);
      if (winner) return winner;
    }
    throw err;
  }

  return { giveawayId, recipientCount: valid.length, totalAmountKobo };
}

async function createRows(
  input: CreateGiveawayInput,
  valid: ReturnType<typeof parseAndDedupeRecipients>["valid"],
  totalAmountKobo: number
): Promise<string> {
  return db.transaction(async (tx: DbTx) => {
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
        idempotencyKey: input.idempotencyKey,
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
}

/** Local-format phone helper reused by the processing engine — kept here to avoid a circular import with create.ts. */
export function recipientLocalPhone(normalizedE164: string): string {
  return toLocalFormat(normalizedE164);
}
