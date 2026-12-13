/**
 * The contract every data/airtime/electricity/cable provider must
 * implement. Nothing outside lib/providers/** and the transaction
 * engine (lib/transactions/**) should ever import a specific provider
 * (e.g. BoltnetClient) directly — always go through VTUProvider so
 * swapping providers is a routing config change, not a rewrite
 * (spec §3, §69).
 */

export type NetworkCode = "MTN" | "GLO" | "AIRTEL" | "9MOBILE";

export interface DataPlan {
  providerPlanId: string;
  network: NetworkCode;
  name: string;
  capacity: string; // e.g. "2GB"
  validity: string; // e.g. "30 days"
  providerCostKobo: number;
  /** True for share plans that the provider lists at ₦0 because they use data the buyer already holds. */
  zeroCostShare?: boolean;
}

export interface PurchaseDataParams {
  network: NetworkCode;
  /** Local format (0801...), not E.164 — providers expect this. */
  localPhoneNumber: string;
  providerPlanId: string;
  clientReference: string; // OUR reference
  idempotencyKey: string;
  isPortedNumber?: boolean;
}

export interface PurchaseAirtimeParams {
  network: NetworkCode;
  localPhoneNumber: string;
  amountKobo: number;
  clientReference: string;
  idempotencyKey: string;
}

export interface PurchaseElectricityParams {
  /** Recipient/customer phone, local format (0801...). Required by VTpass; ignored by providers that don't need it. */
  localPhoneNumber?: string;
  discoCode: string;
  meterNumber: string;
  meterType: "PREPAID" | "POSTPAID";
  amountKobo: number;
  clientReference: string;
  idempotencyKey: string;
}

export interface PurchaseCableParams {
  /** Customer phone, local format (0801...). Required by VTpass; ignored by providers that don't need it. */
  localPhoneNumber?: string;
  /** Amount in kobo we are charging the provider for (the package's provider cost). */
  amountKobo?: number;
  cableProvider: "DSTV" | "GOTV" | "STARTIMES";
  smartcardNumber: string;
  packageCode: string;
  clientReference: string;
  idempotencyKey: string;
}

export interface VerifyElectricityCustomerParams {
  discoCode: string;
  meterNumber: string;
  meterType: "PREPAID" | "POSTPAID";
}

export interface VerifyCableCustomerParams {
  cableProvider: "DSTV" | "GOTV" | "STARTIMES";
  smartcardNumber: string;
}

export interface VerifyCustomerResult {
  customerName: string;
  raw: Record<string, unknown>;
}

export type ProviderTransactionState = "SUCCESS" | "FAILED" | "PENDING" | "UNKNOWN";

export interface ProviderTransactionResult {
  /** Customer-facing delivery details (electricity token, units…), merged into transactions.metadata on success. */
  receipt?: Record<string, unknown>;
  providerReference: string | null;
  clientReference: string;
  state: ProviderTransactionState;
  /** What the provider actually charged us — the source for transactions.providerCostKobo. */
  providerCostKobo: number | null;
  providerMessage: string;
  /** Raw response, persisted to provider_transactions.responsePayload for audit/debugging. */
  raw: Record<string, unknown>;
}

export interface ProviderTransactionStatus {
  /** Same as ProviderTransactionResult.receipt — filled when a requery finds the purchase delivered. */
  receipt?: Record<string, unknown>;
  providerReference: string | null;
  clientReference: string;
  state: ProviderTransactionState;
  providerMessage: string;
  raw: Record<string, unknown>;
}

/** A cable/TV bouquet as listed by the provider; mirrored into service_products by syncCablePlans(). */
export interface CablePlan {
  cableProvider: "DSTV" | "GOTV" | "STARTIMES";
  providerPlanId: string; // unique per provider across all cable services
  name: string;
  providerCostKobo: number;
}

export interface ProviderBalance {
  balanceKobo: number;
  raw: Record<string, unknown>;
}

export interface ProviderHealth {
  status: "HEALTHY" | "DEGRADED" | "DOWN";
  latencyMs: number | null;
  message?: string;
}

/**
 * Every method throws ProviderTimeoutError / ProviderHttpError /
 * ProviderValidationError (see errors.ts) rather than swallowing
 * failures — the transaction engine decides what PENDING_RECONCILIATION
 * / retry / fail-over behavior applies, not the provider adapter.
 */
export interface VTUProvider {
  readonly name: string;

  getDataPlans(network?: NetworkCode): Promise<DataPlan[]>;
  purchaseData(params: PurchaseDataParams): Promise<ProviderTransactionResult>;
  purchaseAirtime(params: PurchaseAirtimeParams): Promise<ProviderTransactionResult>;
  purchaseElectricity(params: PurchaseElectricityParams): Promise<ProviderTransactionResult>;
  purchaseCable(params: PurchaseCableParams): Promise<ProviderTransactionResult>;
  checkTransaction(reference: string): Promise<ProviderTransactionStatus>;
  /** Optional: providers that sell cable list their bouquets here. */
  getCablePlans?(): Promise<CablePlan[]>;
  getBalance(): Promise<ProviderBalance>;
  healthCheck(): Promise<ProviderHealth>;

  /**
   * Look up the account holder's name before money moves, so the
   * customer can catch a mistyped meter/smartcard number (spec §23–24).
   * Throw ProviderValidationError for a provider that doesn't support
   * this rather than returning a fake name — callers must treat a
   * thrown error as "can't pre-verify," never as a blank/failed lookup.
   */
  verifyElectricityCustomer(params: VerifyElectricityCustomerParams): Promise<VerifyCustomerResult>;
  verifyCableCustomer(params: VerifyCableCustomerParams): Promise<VerifyCustomerResult>;
}
