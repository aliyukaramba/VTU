import { executeGenericPurchase } from "./purchase-engine";
import type { PurchaseResult } from "./finalize";

export interface PurchaseElectricityInput {
  userId: string;
  walletId: string;
  businessId?: string;
  discoCode: string; // e.g. "IKEDC", "EKEDC" — spec §23's "Disco selection"
  meterNumber: string;
  meterType: "PREPAID" | "POSTPAID";
  amountKobo: number;
  /** Populated by a prior customer-name-verification call (spec §23) — stored for the receipt, not re-verified here. */
  verifiedCustomerName?: string;
}

export async function purchaseElectricity(input: PurchaseElectricityInput): Promise<PurchaseResult> {
  if (!/^\d{6,13}$/.test(input.meterNumber)) {
    throw new Error(`Invalid meter number: ${input.meterNumber}`);
  }

  return executeGenericPurchase({
    userId: input.userId,
    walletId: input.walletId,
    businessId: input.businessId,
    type: "ELECTRICITY",
    serviceType: "ELECTRICITY",
    service: `${input.discoCode}_${input.meterType}`,
    amountKobo: input.amountKobo,
    metadata: {
      discoCode: input.discoCode,
      meterNumber: input.meterNumber,
      meterType: input.meterType,
      verifiedCustomerName: input.verifiedCustomerName,
    },
    callProvider: (provider, clientReference, idempotencyKey) =>
      provider.purchaseElectricity({
        discoCode: input.discoCode,
        meterNumber: input.meterNumber,
        meterType: input.meterType,
        amountKobo: input.amountKobo,
        clientReference,
        idempotencyKey,
      }),
  });
}
