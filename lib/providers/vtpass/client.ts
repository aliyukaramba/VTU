import { env } from "@/lib/env";
import { ProviderHttpError, ProviderResponseParseError, ProviderTimeoutError } from "@/lib/providers/errors";

/**
 * VTpass (vtpass.com) client — airtime, electricity and cable.
 *
 * Built from the public docs at https://www.vtpass.com/documentation :
 *  - Auth: `api-key` + `public-key` headers on GET, `api-key` + `secret-key` on POST.
 *  - Sandbox: https://sandbox.vtpass.com/api   Live: https://vtpass.com/api
 *  - Money is in NAIRA on the wire; the rest of this app is in kobo, so conversion
 *    happens in provider.ts, never here.
 *  - request_id must start with today's date+time (YYYYMMDDHHmm, Africa/Lagos) and be
 *    >= 12 chars, which is why requestIdFor() exists (see below).
 */

const BASE_URLS = {
  sandbox: "https://sandbox.vtpass.com/api",
  live: "https://vtpass.com/api",
} as const;

export interface VtpassTransaction {
  status?: string; // initiated | pending | delivered (docs), plus failed/reversed seen in practice
  product_name?: string;
  unique_element?: string;
  unit_price?: number | string;
  amount?: number | string;
  total_amount?: number | string; // what VTpass actually debited us (amount minus our commission)
  commission?: number | string;
  transactionId?: string;
  extras?: string | null;
  [key: string]: unknown;
}

export interface VtpassResponse {
  code?: string | number;
  response_description?: string;
  content?: {
    transactions?: VtpassTransaction;
    // merchant-verify fields
    Customer_Name?: string;
    Address?: string;
    Meter_Number?: string;
    Meter_Type?: string;
    Customer_Account_Type?: string;
    Can_Vend?: string;
    Min_Purchase_Amount?: string | number;
    Minimum_Amount?: string | number;
    Renewal_Amount?: string | number;
    Current_Bouquet?: string;
    WrongBillersCode?: boolean;
    error?: string;
    // service-variations fields
    ServiceName?: string;
    serviceID?: string;
    variations?: Array<{ variation_code: string; name: string; variation_amount: string; fixedPrice?: string }>;
    varations?: Array<{ variation_code: string; name: string; variation_amount: string; fixedPrice?: string }>;
    [key: string]: unknown;
  } | null;
  contents?: { balance?: number | string }; // GET /balance
  requestId?: string;
  amount?: number | string;
  purchased_code?: string;
  token?: string;
  units?: string;
  tokenAmount?: number | string;
  customerName?: string;
  customerAddress?: string;
  [key: string]: unknown;
}

interface VtpassClientOptions {
  environment?: "sandbox" | "live";
  baseUrl?: string;
  apiKey?: string;
  publicKey?: string;
  secretKey?: string;
  timeoutMs?: number;
}

export class VtpassClient {
  readonly environment: "sandbox" | "live";
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly publicKey: string;
  private readonly secretKey: string;
  private readonly timeoutMs: number;

  constructor(opts: VtpassClientOptions = {}) {
    this.environment = opts.environment ?? env.VTPASS_ENVIRONMENT;
    this.baseUrl = opts.baseUrl ?? env.VTPASS_API_BASE_URL ?? BASE_URLS[this.environment];
    this.apiKey = (opts.apiKey ?? env.VTPASS_API_KEY ?? "").trim();
    this.publicKey = (opts.publicKey ?? env.VTPASS_PUBLIC_KEY ?? "").trim();
    this.secretKey = (opts.secretKey ?? env.VTPASS_SECRET_KEY ?? "").trim();
    this.timeoutMs = opts.timeoutMs ?? env.VTPASS_REQUEST_TIMEOUT_MS;

    if (!this.apiKey || !this.publicKey || !this.secretKey) {
      throw new Error(
        "VTPASS_API_KEY, VTPASS_PUBLIC_KEY and VTPASS_SECRET_KEY must all be set to use VTpass " +
          "(generate them under Profile → API Keys on https://sandbox.vtpass.com/account)."
      );
    }
  }

  /** POST /pay — buy airtime / electricity / cable. `request_id` is mandatory. */
  pay(payload: { request_id: string; serviceID: string } & Record<string, string | number>): Promise<VtpassResponse> {
    return this.post("/pay", payload, payload.request_id);
  }

  /** POST /merchant-verify — validate a meter / smartcard and fetch the customer name. */
  verify(payload: { serviceID: string; billersCode: string; type?: string }): Promise<VtpassResponse> {
    return this.post("/merchant-verify", payload, payload.billersCode);
  }

  /** POST /requery — authoritative status of a previous /pay by its request_id. */
  requery(requestId: string): Promise<VtpassResponse> {
    return this.post("/requery", { request_id: requestId }, requestId);
  }

  /** GET /service-variations — the bouquets / plans of a service (e.g. dstv). */
  variations(serviceID: string): Promise<VtpassResponse> {
    return this.get(`/service-variations?serviceID=${encodeURIComponent(serviceID)}`);
  }

  /** GET /balance — our VTpass wallet balance (naira). */
  balance(): Promise<VtpassResponse> {
    return this.get("/balance");
  }

  private post(path: string, body: Record<string, unknown>, reference: string): Promise<VtpassResponse> {
    return this.request(path, {
      method: "POST",
      headers: { "Content-Type": "application/json", "api-key": this.apiKey, "secret-key": this.secretKey },
      body: JSON.stringify(body),
    }, reference);
  }

  private get(path: string): Promise<VtpassResponse> {
    return this.request(path, {
      method: "GET",
      headers: { "api-key": this.apiKey, "public-key": this.publicKey },
    }, path);
  }

  private async request(path: string, init: RequestInit, reference: string): Promise<VtpassResponse> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const res = await fetch(`${this.baseUrl}${path}`, { ...init, signal: controller.signal, cache: "no-store" });
      const text = await res.text();

      let parsed: VtpassResponse | null = null;
      try {
        parsed = JSON.parse(text) as VtpassResponse;
      } catch {
        parsed = null;
      }

      // VTpass reports most failures as HTTP 200 + a `code`, and a few (bad credentials) as 4xx WITH a
      // JSON body. Hand any body that carries a `code` to the caller to classify; only a body we can't
      // understand is an HTTP error (non-2xx) or a parse error (2xx).
      // Catalogue calls (service variations) return a `content` object with no `code`, so accept that shape too.
      if (parsed && (parsed.code !== undefined || parsed.contents !== undefined || parsed.content !== undefined)) return parsed;
      if (res.status === 401 || res.status === 403) {
        console.error(
          `[vtpass] ${res.status} on ${path} (${this.environment} @ ${this.baseUrl}): check that VTPASS_API_KEY / VTPASS_PUBLIC_KEY / VTPASS_SECRET_KEY are from the same VTpass environment and that API authentication is enabled.`
        );
      }
      if (!res.ok) throw new ProviderHttpError("VTPASS", res.status, text.slice(0, 300), parsed ?? text);
      throw new ProviderResponseParseError("VTPASS", parsed ?? text.slice(0, 300));
    } catch (err) {
      if ((err as Error)?.name === "AbortError") throw new ProviderTimeoutError("VTPASS", reference);
      throw err;
    } finally {
      clearTimeout(timeout);
    }
  }
}
