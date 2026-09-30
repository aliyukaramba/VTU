import { PaystackProvider } from "./paystack/provider";
import { FlutterwaveProvider } from "./flutterwave/provider";
import type { PaymentProvider } from "./types";

export type PaymentProviderName = "PAYSTACK" | "FLUTTERWAVE";

const REGISTRY: Record<PaymentProviderName, () => PaymentProvider> = {
  PAYSTACK: () => new PaystackProvider(),
  FLUTTERWAVE: () => new FlutterwaveProvider(),
};

export function getPaymentProvider(name: PaymentProviderName): PaymentProvider {
  return REGISTRY[name]();
}

/** Which gateway new fundings use — a config change, not a code change, same pattern as lib/providers/router.ts. */
export function getPrimaryPaymentProviderName(): PaymentProviderName {
  const configured = (process.env.PRIMARY_PAYMENT_PROVIDER ?? "PAYSTACK").toUpperCase();
  if (configured !== "PAYSTACK" && configured !== "FLUTTERWAVE") {
    throw new Error(`Unknown PRIMARY_PAYMENT_PROVIDER "${configured}" — expected PAYSTACK or FLUTTERWAVE`);
  }
  return configured;
}
