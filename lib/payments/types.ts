export interface InitializePaymentParams {
  amountKobo: number;
  email: string;
  internalReference: string;
  callbackUrl: string;
  metadata?: Record<string, unknown>;
}

export interface InitializePaymentResult {
  authorizationUrl: string;
  accessCode: string | null;
  providerReference: string;
}

export interface VerifyPaymentResult {
  providerReference: string;
  internalReference: string;
  amountKobo: number;
  status: "SUCCESS" | "FAILED" | "PENDING";
  raw: Record<string, unknown>;
}

export interface WebhookVerificationResult {
  valid: boolean;
  event: unknown;
}

/**
 * Mirrors the VTUProvider pattern (spec §12): the wallet-funding flow
 * never talks to Paystack/Flutterwave directly, only to whatever
 * implements this. Swapping the default gateway is a config change in
 * lib/payments/router.ts, not a rewrite of app/api/wallet/fund.
 */
export interface PaymentProvider {
  readonly name: string;
  initialize(params: InitializePaymentParams): Promise<InitializePaymentResult>;
  verify(providerReference: string): Promise<VerifyPaymentResult>;
  verifyWebhookSignature(rawBody: string, signatureHeader: string | null): WebhookVerificationResult;
}
