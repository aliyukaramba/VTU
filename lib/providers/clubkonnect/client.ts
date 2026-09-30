import { ProviderHttpError, ProviderTimeoutError } from "@/lib/providers/errors";

/**
 * ClubKonnect (clubkonnect.com, formerly Nellobyte) is one of the
 * providers the spec lists as a future addition (§3). Unlike Amigo,
 * no ClubKonnect documentation was supplied to me, so this client is
 * built from the widely-known shape of their public API (simple GET
 * requests with UserID/APIKey query params, a numeric network code,
 * and a RequestID used as both our client reference and their
 * idempotency key) — it is a best-effort structural template, NOT
 * verified against a live ClubKonnect account or sandbox.
 *
 * TREAT EVERY FIELD NAME AND RESPONSE SHAPE HERE AS UNVERIFIED. Before
 * using this for real money: sign up for a ClubKonnect account, hit
 * their actual current API docs, and diff a real response against the
 * types below.
 */

const CLUBKONNECT_NETWORK_CODES: Record<string, string> = {
  MTN: "01",
  GLO: "02",
  "9MOBILE": "03",
  AIRTEL: "04",
};

export interface ClubKonnectAirtimeResponse {
  status?: string; // e.g. "ORDER_RECEIVED" | "ORDER_COMPLETED" | "ORDER_FAILED" — unverified
  orderid?: string;
  requestid?: string;
  remark?: string;
  [key: string]: unknown;
}

export interface ClubKonnectElectricityResponse {
  status?: string;
  orderid?: string;
  requestid?: string;
  remark?: string;
  token?: string; // prepaid token, if the disco returns one
  [key: string]: unknown;
}

export interface ClubKonnectCableResponse {
  status?: string;
  orderid?: string;
  requestid?: string;
  remark?: string;
  [key: string]: unknown;
}

export interface ClubKonnectVerifyResponse {
  customer_name?: string; // unverified field name — see header comment
  status?: string;
  [key: string]: unknown;
}

export interface ClubKonnectStatusResponse {
  status?: string;
  orderid?: string;
  requestid?: string;
  remark?: string;
  [key: string]: unknown;
}

interface ClubKonnectOptions {
  baseUrl?: string;
  userId?: string;
  apiKey?: string;
  timeoutMs?: number;
}

export class ClubKonnectClient {
  private readonly baseUrl: string;
  private readonly userId: string;
  private readonly apiKey: string;
  private readonly timeoutMs: number;

  constructor(opts: ClubKonnectOptions = {}) {
    this.baseUrl = opts.baseUrl ?? process.env.CLUBKONNECT_API_BASE_URL ?? "https://www.clubkonnect.com/api";
    this.userId = opts.userId ?? process.env.CLUBKONNECT_USER_ID ?? "";
    this.apiKey = opts.apiKey ?? process.env.CLUBKONNECT_API_KEY ?? "";
    this.timeoutMs = opts.timeoutMs ?? 15000;

    if (!this.userId || !this.apiKey) {
      throw new Error("CLUBKONNECT_USER_ID and CLUBKONNECT_API_KEY must be set to use ClubKonnectClient");
    }
  }

  static networkCode(network: string): string {
    const code = CLUBKONNECT_NETWORK_CODES[network];
    if (!code) throw new Error(`Unknown network for ClubKonnect: ${network}`);
    return code;
  }

  async purchaseAirtime(params: {
    network: string;
    phoneNumber: string;
    amountKobo: number;
    requestId: string;
  }): Promise<ClubKonnectAirtimeResponse> {
    return this.get<ClubKonnectAirtimeResponse>("/topup.php", {
      MobileNetwork: ClubKonnectClient.networkCode(params.network),
      Amount: String(params.amountKobo / 100), // assumed naira — VERIFY
      MobileNumber: params.phoneNumber,
      RequestID: params.requestId,
    });
  }

  async purchaseElectricity(params: {
    discoCode: string;
    meterNumber: string;
    meterType: "PREPAID" | "POSTPAID";
    amountKobo: number;
    requestId: string;
  }): Promise<ClubKonnectElectricityResponse> {
    return this.get<ClubKonnectElectricityResponse>("/billpayment.php", {
      ElectricCompany: params.discoCode,
      MeterType: params.meterType === "PREPAID" ? "01" : "02",
      MeterNo: params.meterNumber,
      Amount: String(params.amountKobo / 100),
      RequestID: params.requestId,
    });
  }

  async purchaseCable(params: {
    cableProvider: string;
    smartcardNumber: string;
    packageCode: string;
    requestId: string;
  }): Promise<ClubKonnectCableResponse> {
    return this.get<ClubKonnectCableResponse>("/cablesub.php", {
      CableTV: params.cableProvider,
      SmartCardNo: params.smartcardNumber,
      Package: params.packageCode,
      RequestID: params.requestId,
    });
  }

  async getOrderStatus(requestId: string): Promise<ClubKonnectStatusResponse> {
    return this.get<ClubKonnectStatusResponse>("/order_status.php", { RequestID: requestId });
  }

  async verifyElectricityCustomer(params: { discoCode: string; meterNumber: string; meterType: "PREPAID" | "POSTPAID" }): Promise<ClubKonnectVerifyResponse> {
    return this.get<ClubKonnectVerifyResponse>("/verify_meter.php", {
      ElectricCompany: params.discoCode,
      MeterType: params.meterType === "PREPAID" ? "01" : "02",
      MeterNo: params.meterNumber,
    });
  }

  async verifyCableCustomer(params: { cableProvider: string; smartcardNumber: string }): Promise<ClubKonnectVerifyResponse> {
    return this.get<ClubKonnectVerifyResponse>("/verify_cable.php", {
      CableTV: params.cableProvider,
      SmartCardNo: params.smartcardNumber,
    });
  }

  private async get<T>(path: string, params: Record<string, string>): Promise<T> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs);

    const query = new URLSearchParams({ UserID: this.userId, APIKey: this.apiKey, ...params });

    try {
      const res = await fetch(`${this.baseUrl}${path}?${query.toString()}`, {
        method: "GET",
        signal: controller.signal,
      });

      const text = await res.text();
      let parsed: unknown;
      try {
        parsed = JSON.parse(text);
      } catch {
        // ClubKonnect-style APIs sometimes return bare text status
        // codes rather than JSON — surface it as the `status` field
        // rather than failing to parse entirely.
        parsed = { status: text.trim() };
      }

      if (!res.ok) {
        throw new ProviderHttpError("CLUBKONNECT", res.status, text, parsed);
      }

      return parsed as T;
    } catch (err) {
      if (err instanceof ProviderHttpError) throw err;
      if ((err as Error)?.name === "AbortError") {
        throw new ProviderTimeoutError("CLUBKONNECT", params.RequestID ?? path);
      }
      throw err;
    } finally {
      clearTimeout(timeout);
    }
  }
}
