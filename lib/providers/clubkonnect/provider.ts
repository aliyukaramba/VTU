import { ClubKonnectClient } from "./client";
import { ProviderValidationError } from "@/lib/providers/errors";
import { ulid } from "ulid";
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

function mapStatus(status: string | undefined): ProviderTransactionResult["state"] {
  const s = (status ?? "").toUpperCase();
  if (s.includes("COMPLETED") || s.includes("SUCCESS") || s.includes("DELIVERED")) return "SUCCESS";
  if (s.includes("FAILED") || s.includes("REJECTED") || s.includes("ERROR")) return "FAILED";
  if (s.includes("RECEIVED") || s.includes("PENDING") || s.includes("PROCESSING")) return "PENDING";
  return "UNKNOWN";
}

/**
 * Covers airtime, electricity and cable (spec §22–24 route these to a
 * "separately configured provider" since Amigo's documented API is
 * data-only). See client.ts's header comment — every field name here
 * is an unverified best-effort template, not a confirmed integration.
 */
export class ClubKonnectProvider implements VTUProvider {
  readonly name = "CLUBKONNECT";
  private readonly client: ClubKonnectClient;

  constructor(client?: ClubKonnectClient) {
    this.client = client ?? new ClubKonnectClient();
  }

  async getDataPlans(_network?: NetworkCode): Promise<DataPlan[]> {
    return []; // ClubKonnect routing here is for airtime/electricity/cable only
  }

  async purchaseData(_params: PurchaseDataParams): Promise<ProviderTransactionResult> {
    throw new ProviderValidationError("CLUBKONNECT", "Data purchases are routed through AmigoProvider, not ClubKonnect, in this deployment.");
  }

  async purchaseAirtime(params: PurchaseAirtimeParams): Promise<ProviderTransactionResult> {
    const requestId = params.clientReference;
    const response = await this.client.purchaseAirtime({
      network: params.network,
      phoneNumber: params.localPhoneNumber,
      amountKobo: params.amountKobo,
      requestId,
    });
    return {
      providerReference: response.orderid ?? null,
      clientReference: response.requestid ?? requestId,
      state: mapStatus(response.status),
      providerCostKobo: null, // ClubKonnect's documented response shape for cost passthrough is unverified
      providerMessage: response.remark ?? response.status ?? "No message returned",
      raw: response as Record<string, unknown>,
    };
  }

  async purchaseElectricity(params: PurchaseElectricityParams): Promise<ProviderTransactionResult> {
    const response = await this.client.purchaseElectricity({
      discoCode: params.discoCode,
      meterNumber: params.meterNumber,
      meterType: params.meterType,
      amountKobo: params.amountKobo,
      requestId: params.clientReference,
    });
    return {
      providerReference: response.orderid ?? null,
      clientReference: response.requestid ?? params.clientReference,
      state: mapStatus(response.status),
      providerCostKobo: null,
      providerMessage: response.remark ?? response.status ?? "No message returned",
      raw: response as Record<string, unknown>,
    };
  }

  async purchaseCable(params: PurchaseCableParams): Promise<ProviderTransactionResult> {
    const response = await this.client.purchaseCable({
      cableProvider: params.cableProvider,
      smartcardNumber: params.smartcardNumber,
      packageCode: params.packageCode,
      requestId: params.clientReference,
    });
    return {
      providerReference: response.orderid ?? null,
      clientReference: response.requestid ?? params.clientReference,
      state: mapStatus(response.status),
      providerCostKobo: null,
      providerMessage: response.remark ?? response.status ?? "No message returned",
      raw: response as Record<string, unknown>,
    };
  }

  async checkTransaction(reference: string): Promise<ProviderTransactionStatus> {
    const response = await this.client.getOrderStatus(reference);
    return {
      providerReference: response.orderid ?? null,
      clientReference: response.requestid ?? reference,
      state: mapStatus(response.status),
      providerMessage: response.remark ?? response.status ?? "No message returned",
      raw: response as Record<string, unknown>,
    };
  }

  async getBalance(): Promise<ProviderBalance> {
    // ClubKonnect exposes a balance endpoint in their documented API,
    // but its exact path/shape wasn't available to verify — return an
    // explicit "unknown" rather than fabricate a number.
    return { balanceKobo: 0, raw: { note: "ClubKonnect balance check not implemented — unverified endpoint" } };
  }

  async verifyElectricityCustomer(params: {
    discoCode: string;
    meterNumber: string;
    meterType: "PREPAID" | "POSTPAID";
  }): Promise<{ customerName: string; raw: Record<string, unknown> }> {
    const response = await this.client.verifyElectricityCustomer(params);
    if (!response.customer_name) {
      throw new ProviderValidationError("CLUBKONNECT", "Could not verify this meter — check the number and try again.");
    }
    return { customerName: response.customer_name, raw: response as Record<string, unknown> };
  }

  async verifyCableCustomer(params: {
    cableProvider: "DSTV" | "GOTV" | "STARTIMES";
    smartcardNumber: string;
  }): Promise<{ customerName: string; raw: Record<string, unknown> }> {
    const response = await this.client.verifyCableCustomer(params);
    if (!response.customer_name) {
      throw new ProviderValidationError("CLUBKONNECT", "Could not verify this smartcard — check the number and try again.");
    }
    return { customerName: response.customer_name, raw: response as Record<string, unknown> };
  }

  async healthCheck(): Promise<ProviderHealth> {
    const start = Date.now();
    try {
      await this.client.getOrderStatus(`healthcheck-${ulid()}`);
      return { status: "HEALTHY", latencyMs: Date.now() - start };
    } catch (err) {
      return { status: "DOWN", latencyMs: Date.now() - start, message: err instanceof Error ? err.message : "Unknown error" };
    }
  }
}
