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

export type PaymentProviderName = "TOPIFY";

/**
 * The wallet-funding flow talks to this interface, not to a gateway's API
 * directly, so a different gateway can be added without changing the routes.
 */
export interface PaymentProvider {
  readonly name: string;
  initialize(params: InitializePaymentParams): Promise<InitializePaymentResult>;
  verify(providerReference: string): Promise<VerifyPaymentResult>;
  verifyWebhookSignature(rawBody: string, signatureHeader: string | null): WebhookVerificationResult;
}
