import { normalizeNigerianPhone, toLocalFormat } from "@/lib/security/phone";
import { executeGenericPurchase } from "./purchase-engine";
import type { PurchaseResult } from "./finalize";

export interface PurchaseAirtimeInput {
  userId: string;
  walletId: string;
  businessId?: string;
  network: "MTN" | "GLO" | "AIRTEL" | "9MOBILE";
  rawPhoneNumber: string;
  amountKobo: number; // airtime has no plan/margin structure — the amount IS the face value sent
  idempotencyKeyOverride?: string;
}

export async function purchaseAirtime(input: PurchaseAirtimeInput): Promise<PurchaseResult> {
  const normalized = normalizeNigerianPhone(input.rawPhoneNumber);
  if (!normalized) throw new Error(`Invalid Nigerian phone number: ${input.rawPhoneNumber}`);
  const localPhone = toLocalFormat(normalized);

  return executeGenericPurchase({
    userId: input.userId,
    walletId: input.walletId,
    businessId: input.businessId,
    type: "AIRTIME",
    serviceType: "AIRTIME",
    service: `${input.network}_AIRTIME`,
    amountKobo: input.amountKobo,
    metadata: { network: input.network },
    idempotencyKeyOverride: input.idempotencyKeyOverride,
    callProvider: (provider, clientReference, idempotencyKey) =>
      provider.purchaseAirtime({
        network: input.network,
        localPhoneNumber: localPhone,
        amountKobo: input.amountKobo,
        clientReference,
        idempotencyKey,
      }),
  });
}
