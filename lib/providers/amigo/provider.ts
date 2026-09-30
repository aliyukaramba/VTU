import { AmigoClient } from "./client";
import { ProviderValidationError } from "@/lib/providers/errors";
import { nairaToKobo } from "@/lib/wallet/money";
import { toLocalFormat, normalizeNigerianPhone } from "@/lib/security/phone";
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
  VTUProvider,
} from "@/lib/providers/types";

const NETWORK_TO_AMIGO: Record<NetworkCode, 1 | 2 | 3 | 4> = {
  MTN: 1,
  GLO: 2,
  "9MOBILE": 3,
  AIRTEL: 4,
};

const AMIGO_TO_NETWORK: Record<number, NetworkCode> = {
  1: "MTN",
  2: "GLO",
  3: "9MOBILE",
  4: "AIRTEL",
};

function mapAmigoStatus(status: string | undefined): ProviderTransactionResult["state"] {
  const normalized = (status ?? "").toLowerCase();
  if (["delivered", "success", "successful", "completed"].includes(normalized)) return "SUCCESS";
  if (["failed", "error", "declined"].includes(normalized)) return "FAILED";
  if (["pending", "processing", "queued"].includes(normalized)) return "PENDING";
  return "UNKNOWN";
}

/**
 * Amigo's currently documented developer API only covers mobile DATA
 * (spec §22): do not call this class's methods for airtime/electricity/
 * cable — they throw ProviderValidationError. Route those service types
 * to a separately configured provider via lib/providers/router.ts.
 */
export class AmigoProvider implements VTUProvider {
  readonly name = "AMIGO";
  private readonly client: AmigoClient;

  constructor(client: AmigoClient = new AmigoClient()) {
    this.client = client;
  }

  async getDataPlans(network?: NetworkCode): Promise<DataPlan[]> {
    const plans = await this.client.getPlans();
    return plans
      .filter((p) => (network ? AMIGO_TO_NETWORK[p.network ?? -1] === network : true))
      .map((p) => ({
        providerPlanId: String(p.id),
        network: AMIGO_TO_NETWORK[p.network ?? -1] ?? "MTN",
        name: p.name ?? `Plan ${p.id}`,
        capacity: p.capacity ?? "",
        validity: p.validity ?? "",
        // NOTE: assumes Amigo prices are in naira, per the documented
        // examples in the integration spec. Confirm against a live
        // sandbox response before trusting this in production pricing.
        providerCostKobo: typeof p.price === "number" ? nairaToKobo(p.price) : 0,
      }));
  }

  async purchaseData(params: PurchaseDataParams): Promise<ProviderTransactionResult> {
    const planIdNum = Number(params.providerPlanId);
    if (Number.isNaN(planIdNum)) {
      throw new ProviderValidationError("AMIGO", `Invalid Amigo plan id: ${params.providerPlanId}`);
    }

    const response = await this.client.purchaseData(
      {
        network: NETWORK_TO_AMIGO[params.network],
        mobile_number: params.localPhoneNumber,
        plan: planIdNum,
        Ported_number: params.isPortedNumber ?? true,
        reference: params.clientReference,
      },
      params.idempotencyKey
    );

    return {
      providerReference: response.reference ?? null,
      clientReference: response.client_reference ?? params.clientReference,
      state: mapAmigoStatus(response.status),
      providerCostKobo:
        typeof response.amount_charged === "number" ? nairaToKobo(response.amount_charged) : null,
      providerMessage: response.message ?? response.status ?? "No message returned",
      raw: response as Record<string, unknown>,
    };
  }

  async purchaseAirtime(_params: PurchaseAirtimeParams): Promise<ProviderTransactionResult> {
    throw new ProviderValidationError(
      "AMIGO",
      "Amigo's documented Data API does not cover airtime — route this service through a separately configured AirtimeProvider (spec §22), not AmigoProvider."
    );
  }

  async purchaseElectricity(_params: PurchaseElectricityParams): Promise<ProviderTransactionResult> {
    throw new ProviderValidationError("AMIGO", "AmigoProvider does not support electricity.");
  }

  async purchaseCable(_params: PurchaseCableParams): Promise<ProviderTransactionResult> {
    throw new ProviderValidationError("AMIGO", "AmigoProvider does not support cable TV.");
  }

  async checkTransaction(reference: string): Promise<ProviderTransactionStatus> {
    // Try as an Amigo reference first; callers that have only our
    // client_reference should use checkTransactionByClientReference
    // below instead of guessing which one `reference` is.
    const response = await this.client.getTransactionStatusByReference(reference);
    return {
      providerReference: response.reference ?? reference,
      clientReference: response.client_reference ?? "",
      state: mapAmigoStatus(response.status),
      providerMessage: response.message ?? response.status ?? "No message returned",
      raw: response as Record<string, unknown>,
    };
  }

  async checkTransactionByClientReference(clientReference: string): Promise<ProviderTransactionStatus> {
    const response = await this.client.getTransactionStatusByClientReference(clientReference);
    return {
      providerReference: response.reference ?? null,
      clientReference: response.client_reference ?? clientReference,
      state: mapAmigoStatus(response.status),
      providerMessage: response.message ?? response.status ?? "No message returned",
      raw: response as Record<string, unknown>,
    };
  }

  async getBalance(): Promise<ProviderBalance> {
    const response = await this.client.getWalletBalance();
    return {
      balanceKobo: typeof response.balance === "number" ? nairaToKobo(response.balance) : 0,
      raw: response as Record<string, unknown>,
    };
  }

  async verifyElectricityCustomer(): Promise<import("@/lib/providers/types").VerifyCustomerResult> {
    throw new ProviderValidationError("AMIGO", "AmigoProvider does not support electricity customer verification.");
  }

  async verifyCableCustomer(): Promise<import("@/lib/providers/types").VerifyCustomerResult> {
    throw new ProviderValidationError("AMIGO", "AmigoProvider does not support cable customer verification.");
  }

  async healthCheck(): Promise<ProviderHealth> {
    const start = Date.now();
    try {
      await this.client.getWalletBalance();
      return { status: "HEALTHY", latencyMs: Date.now() - start };
    } catch (err) {
      return {
        status: "DOWN",
        latencyMs: Date.now() - start,
        message: err instanceof Error ? err.message : "Unknown error",
      };
    }
  }

  /** Exposed for callers that already have a local phone number and don't need re-normalization. */
  static toLocalPhone(e164OrLocal: string): string {
    const normalized = normalizeNigerianPhone(e164OrLocal);
    if (!normalized) throw new ProviderValidationError("AMIGO", `Invalid phone number: ${e164OrLocal}`);
    return toLocalFormat(normalized);
  }
}
