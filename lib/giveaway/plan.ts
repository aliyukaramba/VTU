import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { serviceProducts } from "@/lib/db/schema";
import { resolvePrice } from "@/lib/pricing/service";
import { parseAndDedupeRecipients } from "@/lib/security/phone";
import { detectNetwork, type Network } from "./network-detect";

export const NETWORK_LABELS: Record<Network, string> = { MTN: "MTN", GLO: "Glo", AIRTEL: "Airtel", "9MOBILE": "9mobile" };

export interface PlannedRecipient {
  raw: string;
  normalized: string;
  network: Network;
  serviceProductId: string | null; // null for airtime
  amountKobo: number;
}

export interface SkippedRecipient {
  raw: string;
  reason: string;
}

export interface GiveawayPlan {
  sendable: PlannedRecipient[];
  skipped: SkippedRecipient[];
  duplicateCount: number;
  networkCounts: Record<Network, number>;
  totalAmountKobo: number;
}

export class UnavailableSizeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnavailableSizeError";
  }
}

/**
 * Works out who gets paid, how much, and on which network, for a multi-network Giveaway.
 * Each number's network comes from its prefix. Numbers that can't be placed, or whose network
 * doesn't sell the chosen size, are skipped with a reason. Both the preview and the create step use this,
 * so the review screen and the saved Giveaway always agree.
 */
export async function planGiveaway(input: {
  type: "DATA" | "AIRTIME";
  dataSize?: string; // capacity label, e.g. "1GB", for DATA
  airtimeAmountKobo?: number; // fixed amount per recipient, for AIRTIME
  rawRecipientInput: string;
}): Promise<GiveawayPlan> {
  const { valid, invalid, duplicateCount } = parseAndDedupeRecipients(input.rawRecipientInput);

  // Plans for this size, one per network. Only active plans are considered.
  const planByNetwork = new Map<Network, { id: string }>();
  if (input.type === "DATA") {
    if (!input.dataSize) throw new UnavailableSizeError("Choose a data size for this Giveaway.");
    const products = await db.query.serviceProducts.findMany({
      where: and(eq(serviceProducts.serviceType, "DATA"), eq(serviceProducts.capacity, input.dataSize), eq(serviceProducts.status, "ACTIVE")),
    });
    for (const p of products) {
      if (p.network && !planByNetwork.has(p.network as Network)) planByNetwork.set(p.network as Network, { id: p.id });
    }
    if (planByNetwork.size === 0) {
      throw new UnavailableSizeError(`No network is selling ${input.dataSize} right now. Pick another size.`);
    }
  }

  const priceCache = new Map<string, number>();
  const sendable: PlannedRecipient[] = [];
  const skipped: SkippedRecipient[] = invalid.map((v) => ({ raw: v.raw, reason: "Not a valid phone number" }));
  const networkCounts: Record<Network, number> = { MTN: 0, GLO: 0, AIRTEL: 0, "9MOBILE": 0 };

  for (const r of valid) {
    const normalized = r.normalized as string;
    const network = detectNetwork(normalized);
    if (!network) {
      skipped.push({ raw: r.raw, reason: "We couldn't tell the network from this number" });
      continue;
    }

    if (input.type === "AIRTIME") {
      sendable.push({ raw: r.raw, normalized, network, serviceProductId: null, amountKobo: input.airtimeAmountKobo as number });
      networkCounts[network] += 1;
      continue;
    }

    const plan = planByNetwork.get(network);
    if (!plan) {
      skipped.push({ raw: r.raw, reason: `${NETWORK_LABELS[network]} doesn't sell ${input.dataSize} right now` });
      continue;
    }
    const cached = priceCache.get(plan.id);
    const price: number = cached ?? (await resolvePrice(plan.id, "consumer")).priceKobo;
    priceCache.set(plan.id, price);
    sendable.push({ raw: r.raw, normalized, network, serviceProductId: plan.id, amountKobo: price });
    networkCounts[network] += 1;
  }

  const totalAmountKobo = sendable.reduce((sum, r) => sum + r.amountKobo, 0);
  if (!Number.isSafeInteger(totalAmountKobo)) throw new Error("Giveaway total exceeds the safe integer range");

  return { sendable, skipped, duplicateCount, networkCounts, totalAmountKobo };
}
