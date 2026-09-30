import { parseAndDedupeRecipients } from "@/lib/security/phone";
import { assertValidKobo } from "@/lib/wallet/money";
import { getWalletBalance } from "@/lib/wallet/service";

export interface GiveawayPreviewInput {
  rawRecipientInput: string;
  amountPerRecipientKobo: number;
  walletId: string;
}

export interface GiveawayPreview {
  recipientsFound: number;
  validCount: number;
  invalidCount: number;
  duplicateCount: number;
  validRecipients: { raw: string; normalized: string }[];
  invalidFragments: string[];
  amountPerRecipientKobo: number;
  totalAmountKobo: number;
  walletBalanceKobo: number;
  sufficientFunds: boolean;
}

/**
 * Pure preview step (spec §14, steps 1–11): no database writes, no
 * fund reservation. This is what powers the "12 recipients found, 10
 * valid, 2 duplicates removed" screen the person reviews and confirms
 * before anything is created. Call confirmGiveaway (create.ts) only
 * after they approve this.
 */
export async function buildGiveawayPreview(input: GiveawayPreviewInput): Promise<GiveawayPreview> {
  if (input.amountPerRecipientKobo <= 0) {
    throw new Error("Amount per recipient must be greater than zero");
  }

  const { valid, invalid, duplicateCount } = parseAndDedupeRecipients(input.rawRecipientInput);

  const totalAmountKobo = input.amountPerRecipientKobo * valid.length;
  if (!Number.isSafeInteger(totalAmountKobo)) {
    throw new Error("Giveaway total exceeds the safe integer range — reduce recipient count or amount");
  }
  assertValidKobo(totalAmountKobo);

  const wallet = await getWalletBalance(input.walletId);

  return {
    recipientsFound: valid.length + invalid.length + duplicateCount,
    validCount: valid.length,
    invalidCount: invalid.length,
    duplicateCount,
    validRecipients: valid.map((v) => ({ raw: v.raw, normalized: v.normalized as string })),
    invalidFragments: invalid.map((v) => v.raw),
    amountPerRecipientKobo: input.amountPerRecipientKobo,
    totalAmountKobo,
    walletBalanceKobo: wallet.spendableKobo,
    sufficientFunds: wallet.spendableKobo >= totalAmountKobo,
  };
}
