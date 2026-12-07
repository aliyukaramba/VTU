import { ProviderValidationError } from "@/lib/providers/errors";
import type {
  CablePlan,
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
  VerifyCableCustomerParams,
  VerifyCustomerResult,
  VerifyElectricityCustomerParams,
} from "@/lib/providers/types";
import { VtpassClient, type VtpassResponse } from "./client";
import {
  AIRTIME_SERVICE_IDS,
  CABLE_SERVICE_IDS,
  CABLE_USES_SUBSCRIPTION_TYPE,
  DISCOS,
  classifyPurchase,
  classifyRequery,
  extractReceipt,
  isKnownDisco,
  nairaToKobo,
  providerCostKoboOf,
  requestIdFor,
  type Classified,
} from "./mapping";

/**
 * VTpass adapter for AIRTIME, ELECTRICITY and CABLE (data stays on SmartTeck).
 *
 * Money rule: VTpass speaks naira, the rest of the app speaks kobo — every conversion happens in
 * this file. Reference rule: VTpass's request_id is derived from OUR clientReference
 * (requestIdFor), so a requery needs nothing but the clientReference we already store.
 */
export class VtpassProvider implements VTUProvider {
  readonly name = "VTPASS";
  private readonly client: VtpassClient;

  constructor(client?: VtpassClient) {
    this.client = client ?? new VtpassClient();
  }

  // ── Not served by VTpass in this deployment ───────────────────────────────

  async getDataPlans(_network?: NetworkCode): Promise<DataPlan[]> {
    return []; // DATA is routed to SmartTeck
  }

  async purchaseData(_params: PurchaseDataParams): Promise<ProviderTransactionResult> {
    throw new ProviderValidationError("VTPASS", "Data purchases are routed through SmartteckProvider, not VTpass, in this deployment.");
  }

  // ── Purchases ─────────────────────────────────────────────────────────────

  async purchaseAirtime(params: PurchaseAirtimeParams): Promise<ProviderTransactionResult> {
    const serviceID = AIRTIME_SERVICE_IDS[params.network];
    if (!serviceID) return this.rejected(params.clientReference, `Unsupported airtime network: ${params.network}`);

    const res = await this.client.pay({
      request_id: requestIdFor(params.clientReference),
      serviceID,
      amount: params.amountKobo / 100,
      phone: params.localPhoneNumber,
    });
    return this.toResult(res, params.clientReference, classifyPurchase(res));
  }

  async purchaseElectricity(params: PurchaseElectricityParams): Promise<ProviderTransactionResult> {
    if (!isKnownDisco(params.discoCode)) return this.rejected(params.clientReference, `Unsupported electricity company: ${params.discoCode}`);
    if (!params.localPhoneNumber) return this.rejected(params.clientReference, "A customer phone number is required for electricity purchases.");

    const res = await this.client.pay({
      request_id: requestIdFor(params.clientReference),
      serviceID: DISCOS[params.discoCode]!.serviceID,
      billersCode: params.meterNumber,
      variation_code: params.meterType.toLowerCase(), // "prepaid" | "postpaid"
      amount: params.amountKobo / 100,
      phone: params.localPhoneNumber,
    });
    return this.toResult(res, params.clientReference, classifyPurchase(res));
  }

  async purchaseCable(params: PurchaseCableParams): Promise<ProviderTransactionResult> {
    const serviceID = CABLE_SERVICE_IDS[params.cableProvider];
    if (!serviceID) return this.rejected(params.clientReference, `Unsupported cable provider: ${params.cableProvider}`);
    if (!params.localPhoneNumber) return this.rejected(params.clientReference, "A customer phone number is required for cable purchases.");

    // service_products.providerPlanId is stored as "<serviceID>:<variation_code>" (see getCablePlans).
    const variationCode = params.packageCode.includes(":") ? params.packageCode.slice(params.packageCode.indexOf(":") + 1) : params.packageCode;

    const payload: Record<string, string | number> = {
      request_id: requestIdFor(params.clientReference),
      serviceID,
      billersCode: params.smartcardNumber,
      variation_code: variationCode,
      phone: params.localPhoneNumber,
    };
    if (params.amountKobo && params.amountKobo > 0) payload.amount = params.amountKobo / 100;
    // "change" = buy this bouquet (new or switching). Renewing at the decoder's own price is a separate flow.
    if (CABLE_USES_SUBSCRIPTION_TYPE.has(params.cableProvider)) payload.subscription_type = "change";

    const res = await this.client.pay(payload as { request_id: string; serviceID: string } & Record<string, string | number>);
    return this.toResult(res, params.clientReference, classifyPurchase(res));
  }

  // ── Status / account ──────────────────────────────────────────────────────

  /** `reference` is OUR clientReference (what reconciliation passes to non-SmartTeck providers). */
  async checkTransaction(reference: string): Promise<ProviderTransactionStatus> {
    const res = await this.client.requery(requestIdFor(reference));
    const { state, message } = classifyRequery(res);
    return {
      providerReference: res.content?.transactions?.transactionId ?? null,
      clientReference: reference,
      state,
      providerMessage: message,
      receipt: state === "SUCCESS" ? extractReceipt(res) : undefined,
      raw: res as Record<string, unknown>,
    };
  }

  async getBalance(): Promise<ProviderBalance> {
    const res = await this.client.balance();
    const kobo = nairaToKobo(res.contents?.balance);
    if (kobo === null) throw new ProviderValidationError("VTPASS", "VTpass did not return a wallet balance.");
    return { balanceKobo: kobo, raw: res as Record<string, unknown> };
  }

  async healthCheck(): Promise<ProviderHealth> {
    const start = Date.now();
    try {
      await this.getBalance();
      const latencyMs = Date.now() - start;
      return { status: latencyMs > 5000 ? "DEGRADED" : "HEALTHY", latencyMs };
    } catch (err) {
      return { status: "DOWN", latencyMs: Date.now() - start, message: err instanceof Error ? err.message : "Unknown error" };
    }
  }

  // ── Customer verification (so a mistyped meter/smartcard is caught before money moves) ──

  async verifyElectricityCustomer(params: VerifyElectricityCustomerParams): Promise<VerifyCustomerResult> {
    if (!isKnownDisco(params.discoCode)) throw new ProviderValidationError("VTPASS", `Unsupported electricity company: ${params.discoCode}`);

    const res = await this.client.verify({
      serviceID: DISCOS[params.discoCode]!.serviceID,
      billersCode: params.meterNumber,
      type: params.meterType.toLowerCase(),
    });
    const c = res.content;
    if (String(res.code) !== "000" || !c?.Customer_Name || c.WrongBillersCode === true || c.error) {
      throw new ProviderValidationError("VTPASS", "Could not verify this meter — check the number and the meter type, then try again.");
    }
    if (typeof c.Can_Vend === "string" && c.Can_Vend.toLowerCase() === "no") {
      throw new ProviderValidationError("VTPASS", "This meter can't be recharged right now. Please try again later or contact your electricity company.");
    }
    return {
      customerName: c.Customer_Name,
      raw: {
        Customer_Name: c.Customer_Name,
        Address: c.Address,
        Meter_Type: c.Meter_Type,
        Customer_Account_Type: c.Customer_Account_Type,
        Min_Purchase_Amount: c.Min_Purchase_Amount ?? c.Minimum_Amount,
      },
    };
  }

  async verifyCableCustomer(params: VerifyCableCustomerParams): Promise<VerifyCustomerResult> {
    const serviceID = CABLE_SERVICE_IDS[params.cableProvider];
    if (!serviceID) throw new ProviderValidationError("VTPASS", `Unsupported cable provider: ${params.cableProvider}`);

    const res = await this.client.verify({ serviceID, billersCode: params.smartcardNumber });
    const c = res.content;
    if (String(res.code) !== "000" || !c?.Customer_Name || c.WrongBillersCode === true || c.error) {
      throw new ProviderValidationError("VTPASS", "Could not verify this smartcard — check the number and try again.");
    }
    return {
      customerName: c.Customer_Name,
      raw: { Customer_Name: c.Customer_Name, Status: c.Status, Current_Bouquet: c.Current_Bouquet, Due_Date: c.Due_Date },
    };
  }

  // ── Cable catalogue ───────────────────────────────────────────────────────

  /**
   * All bouquets for DSTV, GOTV and Startimes. Throws if ANY of the three lookups fails: the caller
   * (syncCablePlans) pauses plans that are missing from the result, so a half-fetched catalogue
   * would wrongly pause every plan of the service that failed.
   */
  async getCablePlans(): Promise<CablePlan[]> {
    const plans: CablePlan[] = [];
    for (const [cableProvider, serviceID] of Object.entries(CABLE_SERVICE_IDS) as [CablePlan["cableProvider"], string][]) {
      const res = await this.client.variations(serviceID);
      const list = res.content?.variations ?? res.content?.varations;
      if (!Array.isArray(list) || list.length === 0) {
        throw new ProviderValidationError("VTPASS", `VTpass returned no ${serviceID} bouquets — refusing to sync a partial catalogue.`);
      }
      for (const v of list) {
        const cost = nairaToKobo(v.variation_amount);
        if (!v.variation_code || cost === null || cost <= 0) continue;
        plans.push({ cableProvider, providerPlanId: `${serviceID}:${v.variation_code}`, name: v.name, providerCostKobo: cost });
      }
    }
    return plans;
  }

  // ── Helpers ───────────────────────────────────────────────────────────────

  private toResult(res: VtpassResponse, clientReference: string, c: Classified): ProviderTransactionResult {
    return {
      providerReference: res.content?.transactions?.transactionId ?? null,
      clientReference,
      state: c.state,
      providerCostKobo: c.state === "SUCCESS" ? providerCostKoboOf(res) : null,
      providerMessage: c.message,
      receipt: c.state === "SUCCESS" ? extractReceipt(res) : undefined,
      raw: res as Record<string, unknown>,
    };
  }

  /**
   * We refused to send the request at all (nothing reached VTpass), so FAILED is certain and the
   * customer is refunded immediately. Throwing here would instead park the already-debited
   * purchase in PENDING_RECONCILIATION for a human.
   */
  private rejected(clientReference: string, message: string): ProviderTransactionResult {
    return { providerReference: null, clientReference, state: "FAILED", providerCostKobo: null, providerMessage: message, raw: { rejectedLocally: message } };
  }
}
