import { SmartteckClient } from "./client";
import { ProviderValidationError } from "@/lib/providers/errors";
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

const NETWORK_TO_SMARTTECK: Record<NetworkCode, 1 | 2 | 3 | 4> = {
  MTN: 1,
  GLO: 2,
  "9MOBILE": 3,
  AIRTEL: 4,
};

const SMARTTECK_TO_NETWORK: Record<number, NetworkCode> = {
  1: "MTN",
  2: "GLO",
  3: "9MOBILE",
  4: "AIRTEL",
};

function networkFromPlan(value: unknown): NetworkCode | null {
  if (typeof value === "number" || (typeof value === "string" && /^\d+$/.test(value))) {
    return SMARTTECK_TO_NETWORK[Number(value)] ?? null;
  }
  if (typeof value === "string") {
    const upper = value.toUpperCase().replace(/\s+/g, "");
    if (upper === "ETISALAT") return "9MOBILE";
    if (upper === "MTN" || upper === "GLO" || upper === "AIRTEL" || upper === "9MOBILE") return upper;
  }
  return null;
}

/** SmartTeck sends naira as a number or a string ("1500.00"). Returns kobo, or null if it isn't a number. */
function nairaToKoboOrNull(value: unknown): number | null {
  const naira = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  return Number.isFinite(naira) ? Math.round(naira * 100) : null;
}

function mapStatus(status: unknown): ProviderTransactionResult["state"] {
  const normalized = typeof status === "string" ? status.toLowerCase() : "";
  if (normalized === "successful" || normalized === "success") return "SUCCESS";
  if (normalized === "failed") return "FAILED";
  if (normalized === "pending") return "PENDING";
  return "UNKNOWN";
}

/** The first validation or business-rule message in a 422 body, or the top-level message. */
function rejectionMessage(body: Record<string, unknown>): string {
  const errors = body.errors;
  if (errors && typeof errors === "object") {
    for (const value of Object.values(errors as Record<string, unknown>)) {
      if (Array.isArray(value) && typeof value[0] === "string") return value[0];
    }
  }
  return typeof body.message === "string" ? body.message : "SmartTeck rejected this purchase.";
}

/**
 * SmartTeck adapter for DATA (docs.smartteck.ng/docs/v1). It sells data only, so airtime, electricity
 * and cable go through VTpass (see lib/providers/router.ts). SmartTeck has no status lookup, so a
 * PENDING purchase is settled by SmartTeck's webhook (lib/providers/smartteck/events.ts).
 */
export class SmartteckProvider implements VTUProvider {
  readonly name = "SMARTTECK";
  private readonly client: SmartteckClient;

  constructor(client: SmartteckClient = new SmartteckClient()) {
    this.client = client;
  }

  async getDataPlans(network?: NetworkCode): Promise<DataPlan[]> {
    const body = await this.client.getDataPlans();
    const list = Array.isArray(body) ? body : (body as { data?: unknown } | undefined)?.data;
    if (!Array.isArray(list)) {
      throw new Error("SmartTeck returned an unexpected data plan list.");
    }

    return list.flatMap((raw: Record<string, unknown>) => {
      const planNetwork = networkFromPlan(raw.network);
      if (!planNetwork || (network && planNetwork !== network)) return [];

      const capacity = `${raw.size ?? ""}${raw.volume ?? ""}`.trim();
      const type = typeof raw.type === "string" ? raw.type : "";
      return [
        {
          providerPlanId: String(raw.id),
          network: planNetwork,
          name: [type, capacity].filter(Boolean).join(" ") || `Plan ${String(raw.id)}`,
          capacity,
          validity: typeof raw.validity === "string" ? raw.validity : String(raw.validity ?? ""),
          providerCostKobo: nairaToKoboOrNull(raw.amount) ?? 0,
        },
      ];
    });
  }

  async purchaseData(params: PurchaseDataParams): Promise<ProviderTransactionResult> {
    const plan = Number(params.providerPlanId);
    if (!Number.isInteger(plan) || plan <= 0) {
      throw new ProviderValidationError("SMARTTECK", `Invalid SmartTeck plan id: ${params.providerPlanId}`);
    }

    const { httpStatus, body } = await this.client.purchaseData(
      {
        plan,
        mobile_number: params.localPhoneNumber,
        network: NETWORK_TO_SMARTTECK[params.network],
      },
      params.clientReference
    );

    const record = ((body as { data?: unknown }).data ?? body) as Record<string, unknown>;

    // A 422 without a purchase record is a validation or business-rule rejection: nothing was delivered,
    // so it is a definite failure and the engine refunds it.
    if (httpStatus === 422 && typeof record.Status !== "string") {
      return {
        providerReference: null,
        clientReference: params.clientReference,
        state: "FAILED",
        providerCostKobo: null,
        providerMessage: rejectionMessage(body as Record<string, unknown>),
        raw: body as Record<string, unknown>,
      };
    }

    return {
      providerReference: typeof record.ident === "string" ? record.ident : null,
      clientReference: params.clientReference,
      state: mapStatus(record.Status),
      providerCostKobo: nairaToKoboOrNull(record.amount),
      providerMessage:
        (typeof record.api_response === "string" && record.api_response) ||
        (typeof record.description === "string" && record.description) ||
        (typeof record.Status === "string" && record.Status) ||
        "No message returned",
      raw: body as Record<string, unknown>,
    };
  }

  async purchaseAirtime(_params: PurchaseAirtimeParams): Promise<ProviderTransactionResult> {
    throw new ProviderValidationError("SMARTTECK", "SmartTeck is used for data only. Airtime goes through VTpass.");
  }

  async purchaseElectricity(_params: PurchaseElectricityParams): Promise<ProviderTransactionResult> {
    throw new ProviderValidationError("SMARTTECK", "SmartTeck is used for data only. Electricity goes through VTpass.");
  }

  async purchaseCable(_params: PurchaseCableParams): Promise<ProviderTransactionResult> {
    throw new ProviderValidationError("SMARTTECK", "SmartTeck is used for data only. Cable goes through VTpass.");
  }

  /**
   * SmartTeck documents no status lookup. Reporting PENDING leaves the purchase for its webhook.
   * After repeated requeries with no webhook, reconciliation escalates it to an admin.
   */
  async checkTransaction(reference: string): Promise<ProviderTransactionStatus> {
    return {
      providerReference: reference,
      clientReference: "",
      state: "PENDING",
      providerMessage: "SmartTeck has no status lookup; waiting for its webhook.",
      raw: {},
    };
  }

  async getBalance(): Promise<ProviderBalance> {
    throw new ProviderValidationError("SMARTTECK", "SmartTeck's documented API has no wallet balance endpoint.");
  }

  async verifyElectricityCustomer(_params: VerifyElectricityCustomerParams): Promise<VerifyCustomerResult> {
    throw new ProviderValidationError("SMARTTECK", "SmartTeck does not support electricity customer verification.");
  }

  async verifyCableCustomer(_params: VerifyCableCustomerParams): Promise<VerifyCustomerResult> {
    throw new ProviderValidationError("SMARTTECK", "SmartTeck does not support cable customer verification.");
  }

  async healthCheck(): Promise<ProviderHealth> {
    const start = Date.now();
    try {
      await this.client.getDataPlans();
      return { status: "HEALTHY", latencyMs: Date.now() - start };
    } catch (err) {
      return {
        status: "DOWN",
        latencyMs: Date.now() - start,
        message: err instanceof Error ? err.message : "Unknown error",
      };
    }
  }
}
