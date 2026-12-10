import { BoltnetClient } from "./client";
import { BOLTNET_DATA_PLANS } from "./plans";
import {
  mapBoltnetStatus,
  nairaToKoboOrNull,
  NETWORK_TO_BOLTNET,
  recordOf,
  rejectionMessage,
} from "./mapping";
import { ProviderHttpError, ProviderValidationError } from "@/lib/providers/errors";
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

const PROVIDER = "BOLTNET";

/**
 * Boltnet adapter for DATA (https://api.boltnet.com.ng). Selected with DATA_PROVIDER=boltnet
 * (see lib/providers/router.ts). Airtime, electricity and cable are not handled here.
 *
 * request_id is our clientReference, so a timed-out purchase can be looked up and a retry can never
 * be charged twice (Boltnet returns the existing transaction for a repeated request_id).
 */
export class BoltnetProvider implements VTUProvider {
  readonly name = PROVIDER;
  private readonly client: BoltnetClient;

  constructor(client: BoltnetClient = new BoltnetClient()) {
    this.client = client;
  }

  async getDataPlans(network?: NetworkCode): Promise<DataPlan[]> {
    if (BOLTNET_DATA_PLANS.length === 0) {
      throw new ProviderValidationError(
        PROVIDER,
        "No Boltnet data plans are configured. Add them to lib/providers/boltnet/plans.ts before running Sync plans."
      );
    }
    return BOLTNET_DATA_PLANS.filter((p) => !network || p.network === network);
  }

  async purchaseData(params: PurchaseDataParams): Promise<ProviderTransactionResult> {
    const plan = Number(params.providerPlanId);
    if (!Number.isInteger(plan) || plan <= 0) {
      throw new ProviderValidationError(PROVIDER, `Invalid Boltnet plan id: ${params.providerPlanId}`);
    }
    const network = NETWORK_TO_BOLTNET[params.network];
    if (!network) {
      throw new ProviderValidationError(PROVIDER, `Unsupported network for Boltnet: ${params.network}`);
    }

    const { httpStatus, body } = await this.client.purchaseData({
      network,
      mobile_number: params.localPhoneNumber,
      plan,
      Ported_number: params.isPortedNumber ?? false,
      request_id: params.clientReference,
    });

    // A documented rejection (bad plan, bad number, insufficient balance, unknown network) means nothing was
    // delivered or charged, so it is a definite failure and the engine refunds it.
    if (httpStatus >= 400) {
      return {
        providerReference: null,
        clientReference: params.clientReference,
        state: "FAILED",
        providerCostKobo: null,
        providerMessage: rejectionMessage(body),
        raw: body as Record<string, unknown>,
      };
    }

    const record = recordOf(body);
    return {
      providerReference: typeof record.ident === "string" ? record.ident : null,
      clientReference: params.clientReference,
      state: mapBoltnetStatus(record.Status),
      providerCostKobo: nairaToKoboOrNull(record.amount),
      providerMessage:
        (typeof record.api_response === "string" && record.api_response) ||
        (typeof record.Status === "string" && record.Status) ||
        "No message returned",
      raw: body as Record<string, unknown>,
    };
  }

  /**
   * Looks up a purchase by our request_id. A 404 is thrown as ProviderHttpError so reconciliation treats it as
   * "not found" (see lib/reconciliation/transaction.ts). Anything without a clear Status stays UNKNOWN.
   */
  async checkTransaction(reference: string): Promise<ProviderTransactionStatus> {
    const { body } = await this.client.getTransactionByRequestId(reference);
    const record = recordOf(body);
    return {
      providerReference: typeof record.ident === "string" ? record.ident : null,
      clientReference: reference,
      state: mapBoltnetStatus(record.Status),
      providerMessage:
        (typeof record.api_response === "string" && record.api_response) ||
        (typeof record.Status === "string" && record.Status) ||
        "No status returned",
      raw: body as Record<string, unknown>,
    };
  }

  async purchaseAirtime(_params: PurchaseAirtimeParams): Promise<ProviderTransactionResult> {
    throw new ProviderValidationError(PROVIDER, "Boltnet airtime is not wired up yet. Airtime goes through VTpass.");
  }

  async purchaseElectricity(_params: PurchaseElectricityParams): Promise<ProviderTransactionResult> {
    throw new ProviderValidationError(PROVIDER, "Boltnet is used for data only. Electricity goes through VTpass.");
  }

  async purchaseCable(_params: PurchaseCableParams): Promise<ProviderTransactionResult> {
    throw new ProviderValidationError(PROVIDER, "Boltnet is used for data only. Cable goes through VTpass.");
  }

  async getBalance(): Promise<ProviderBalance> {
    throw new ProviderValidationError(PROVIDER, "Boltnet's documented API has no wallet balance endpoint.");
  }

  async verifyElectricityCustomer(_params: VerifyElectricityCustomerParams): Promise<VerifyCustomerResult> {
    throw new ProviderValidationError(PROVIDER, "Boltnet does not support electricity customer verification.");
  }

  async verifyCableCustomer(_params: VerifyCableCustomerParams): Promise<VerifyCustomerResult> {
    throw new ProviderValidationError(PROVIDER, "Boltnet does not support cable customer verification.");
  }

  /**
   * Boltnet has no ping endpoint, so this uses a lookup for a request_id that never existed. The API is
   * reachable and the key accepted if it answers at all, including 404 "not found". A rejected key (401) or
   * no answer is DOWN.
   */
  async healthCheck(): Promise<ProviderHealth> {
    const start = Date.now();
    try {
      await this.client.getTransactionByRequestId("healthcheck-probe-do-not-create");
      return { status: "HEALTHY", latencyMs: Date.now() - start };
    } catch (err) {
      if (err instanceof ProviderHttpError && [400, 404, 422].includes(err.httpStatus)) {
        return { status: "HEALTHY", latencyMs: Date.now() - start };
      }
      return {
        status: "DOWN",
        latencyMs: Date.now() - start,
        message: err instanceof Error ? err.message : "Unknown error",
      };
    }
  }
}
