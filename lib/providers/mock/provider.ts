import type {
  DataPlan,
  NetworkCode,
  ProviderBalance,
  ProviderHealth,
  ProviderTransactionResult,
  ProviderTransactionStatus,
  PurchaseAirtimeParams,
  PurchaseCableParams,
  PurchaseDataParams,
  PurchaseElectricityParams,
  VerifyCableCustomerParams,
  VerifyCustomerResult,
  VerifyElectricityCustomerParams,
  VTUProvider,
} from "@/lib/providers/types";

const MOCK_PLANS: DataPlan[] = [
  { providerPlanId: "mock-mtn-1gb", network: "MTN", name: "1GB - 30 Days", capacity: "1GB", validity: "30 days", providerCostKobo: 30000 },
  { providerPlanId: "mock-mtn-2gb", network: "MTN", name: "2GB - 30 Days", capacity: "2GB", validity: "30 days", providerCostKobo: 55000 },
  { providerPlanId: "mock-glo-1gb", network: "GLO", name: "1GB - 30 Days", capacity: "1GB", validity: "30 days", providerCostKobo: 28000 },
  { providerPlanId: "mock-airtel-2gb", network: "AIRTEL", name: "2GB - 30 Days", capacity: "2GB", validity: "30 days", providerCostKobo: 52000 },
  { providerPlanId: "mock-9mobile-1gb", network: "9MOBILE", name: "1GB - 30 Days", capacity: "1GB", validity: "30 days", providerCostKobo: 27000 },
];

/**
 * Deterministic, in-memory provider used in dev and integration tests
 * (spec §67, §59): no network calls, no real money. Behavior is driven
 * by the phone number's last digit so tests can exercise every outcome
 * on demand instead of relying on SmartTeck's real sandbox being up:
 *   ...0 -> SUCCESS
 *   ...1 -> FAILED
 *   ...2 -> simulated timeout (throws, mimicking ProviderTimeoutError)
 *   anything else -> SUCCESS
 * Seeded as `providers.name = 'MOCK'`, `isEnabled = NODE_ENV !== 'production'`
 * — lib/providers/router.ts refuses to route to it when SMARTTECK_ENVIRONMENT
 * is "live", as a second layer of protection against it ever firing for
 * real money.
 */
export class MockProvider implements VTUProvider {
  readonly name = "MOCK";

  async getDataPlans(network?: NetworkCode): Promise<DataPlan[]> {
    return network ? MOCK_PLANS.filter((p) => p.network === network) : MOCK_PLANS;
  }

  async purchaseData(params: PurchaseDataParams): Promise<ProviderTransactionResult> {
    return this.simulate(params.clientReference, params.localPhoneNumber, 30000);
  }

  async purchaseAirtime(params: PurchaseAirtimeParams): Promise<ProviderTransactionResult> {
    return this.simulate(params.clientReference, params.localPhoneNumber, params.amountKobo);
  }

  async purchaseElectricity(params: PurchaseElectricityParams): Promise<ProviderTransactionResult> {
    return this.simulate(params.clientReference, params.meterNumber, params.amountKobo);
  }

  async purchaseCable(params: PurchaseCableParams): Promise<ProviderTransactionResult> {
    return this.simulate(params.clientReference, params.smartcardNumber, 0);
  }

  async checkTransaction(reference: string): Promise<ProviderTransactionStatus> {
    return {
      providerReference: reference,
      clientReference: reference,
      state: "SUCCESS",
      providerMessage: "Mock transaction confirmed",
      raw: { mock: true },
    };
  }

  async getBalance(): Promise<ProviderBalance> {
    return { balanceKobo: 500_000_00, raw: { mock: true } };
  }

  async healthCheck(): Promise<ProviderHealth> {
    return { status: "HEALTHY", latencyMs: 5 };
  }

  /** Deterministic synthetic name so tests can assert on it without hitting a real provider. */
  async verifyElectricityCustomer(params: VerifyElectricityCustomerParams): Promise<VerifyCustomerResult> {
    return { customerName: `Test Customer ${params.meterNumber.slice(-4)}`, raw: { mock: true } };
  }

  async verifyCableCustomer(params: VerifyCableCustomerParams): Promise<VerifyCustomerResult> {
    return { customerName: `Test Customer ${params.smartcardNumber.slice(-4)}`, raw: { mock: true } };
  }

  private async simulate(
    clientReference: string,
    identifierForOutcome: string,
    providerCostKobo: number
  ): Promise<ProviderTransactionResult> {
    const lastDigit = identifierForOutcome.trim().slice(-1);

    if (lastDigit === "2") {
      // Simulate a genuine timeout: the caller's retry/reconciliation
      // path (lib/providers/errors.ts ProviderTimeoutError) is what
      // should handle this, not a normal FAILED result.
      const { ProviderTimeoutError } = await import("@/lib/providers/errors");
      throw new ProviderTimeoutError("MOCK", clientReference);
    }

    if (lastDigit === "1") {
      return {
        providerReference: `mock_${clientReference}`,
        clientReference,
        state: "FAILED",
        providerCostKobo: null,
        providerMessage: "Simulated failure: invalid recipient",
        raw: { mock: true, outcome: "FAILED" },
      };
    }

    return {
      providerReference: `mock_${clientReference}`,
      clientReference,
      state: "SUCCESS",
      providerCostKobo,
      providerMessage: "Simulated success",
      raw: { mock: true, outcome: "SUCCESS" },
    };
  }
}
