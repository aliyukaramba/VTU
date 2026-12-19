import { assertValidKobo } from "@/lib/wallet/money";
import { getWalletBalance } from "@/lib/wallet/service";
import { planGiveaway, type SkippedRecipient } from "@/lib/giveaway/plan";
import type { Network } from "@/lib/giveaway/network-detect";

export interface GiveawayPreviewInput {
  type: "DATA" | "AIRTIME";
  dataSize?: string; // DATA only, e.g. "1GB"
  airtimeAmountKobo?: number; // AIRTIME only
  rawRecipientInput: string;
  walletId: string;
}

export interface GiveawayPreview {
  type: "DATA" | "AIRTIME";
  dataSize: string | null;
  recipients: { raw: string; normalized: string; network: Network; amountKobo: number }[];
  sendableCount: number;
  skipped: SkippedRecipient[];
  duplicateCount: number;
  networkCounts: Record<Network, number>;
  totalAmountKobo: number;
  walletBalanceKobo: number;
  sufficientFunds: boolean;
}

/**
 * Pure preview step: no database writes, no fund reservation. It uses the same planGiveaway the create step uses,
 * so the review screen and the saved Giveaway always agree. Call createGiveaway only after the person approves it.
 */
export async function buildGiveawayPreview(input: GiveawayPreviewInput): Promise<GiveawayPreview> {
  const plan = await planGiveaway({
    type: input.type,
    dataSize: input.dataSize,
    airtimeAmountKobo: input.airtimeAmountKobo,
    rawRecipientInput: input.rawRecipientInput,
  });

  assertValidKobo(plan.totalAmountKobo);
  const wallet = await getWalletBalance(input.walletId);

  return {
    type: input.type,
    dataSize: input.dataSize ?? null,
    recipients: plan.sendable.map((r) => ({ raw: r.raw, normalized: r.normalized, network: r.network, amountKobo: r.amountKobo })),
    sendableCount: plan.sendable.length,
    skipped: plan.skipped,
    duplicateCount: plan.duplicateCount,
    networkCounts: plan.networkCounts,
    totalAmountKobo: plan.totalAmountKobo,
    walletBalanceKobo: wallet.spendableKobo,
    sufficientFunds: wallet.spendableKobo >= plan.totalAmountKobo,
  };
}
