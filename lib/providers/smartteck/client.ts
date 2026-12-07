import { env } from "@/lib/env";
import { ProviderHttpError, ProviderTimeoutError } from "@/lib/providers/errors";

/**
 * Thin wrapper around SmartTeck's data endpoints (docs.smartteck.ng/docs/v1):
 *   GET  /api/data_plans
 *   POST /api/data/{reference}   (the reference makes retries idempotent)
 * Only these documented endpoints are used. SmartTeck has no status lookup for data purchases;
 * pending purchases are settled by its webhooks (see events.ts).
 *
 * SmartTeck network codes: 1=MTN, 2=Glo, 3=9mobile, 4=Airtel.
 */

export interface SmartteckDataPurchaseRequest {
  plan: number;
  mobile_number: string;
  network: 1 | 2 | 3 | 4;
}

export interface SmartteckPlan {
  id: number;
  size?: string | number;
  volume?: string;
  validity?: string;
  amount?: string | number;
  network?: number | string;
  type?: string;
  [key: string]: unknown;
}

interface SmartteckClientOptions {
  baseUrl?: string;
  token?: string;
  timeoutMs?: number;
}

export class SmartteckClient {
  private readonly baseUrl: string;
  private readonly token: string;
  private readonly timeoutMs: number;

  constructor(opts: SmartteckClientOptions = {}) {
    this.baseUrl = (opts.baseUrl ?? env.SMARTTECK_API_BASE_URL).replace(/\/+$/, "");
    this.token = opts.token ?? env.SMARTTECK_API_TOKEN;
    this.timeoutMs = opts.timeoutMs ?? env.SMARTTECK_REQUEST_TIMEOUT_MS;
  }

  /** Plan list. Returns the raw body; the provider adapter maps it. */
  async getDataPlans(): Promise<unknown> {
    const { body } = await this.request("GET", "/api/data_plans");
    return body;
  }

  /**
   * A 200 (delivered or pending) and a 422 (rejected or failed) both carry a purchase outcome,
   * so both are returned for the adapter to classify. Anything else is a failure to talk to SmartTeck.
   */
  async purchaseData(
    payload: SmartteckDataPurchaseRequest,
    reference: string
  ): Promise<{ httpStatus: number; body: unknown }> {
    return this.request("POST", `/api/data/${encodeURIComponent(reference)}`, payload);
  }

  private async request(
    method: "GET" | "POST",
    path: string,
    body?: unknown
  ): Promise<{ httpStatus: number; body: unknown }> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const res = await fetch(`${this.baseUrl}${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${this.token}`,
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });

      const text = await res.text();
      let parsed: unknown = undefined;
      try {
        parsed = text ? JSON.parse(text) : undefined;
      } catch {
        // Non-JSON body: kept as raw text in the error below so nothing is lost.
      }

      if (res.status === 200 || res.status === 422) {
        return { httpStatus: res.status, body: parsed ?? {} };
      }

      const message =
        (parsed as { message?: string } | undefined)?.message || text || res.statusText;
      throw new ProviderHttpError("SMARTTECK", res.status, message, parsed ?? text);
    } catch (err) {
      if (err instanceof ProviderHttpError) throw err;
      if (err instanceof Error && err.name === "AbortError") {
        throw new ProviderTimeoutError("SMARTTECK", path);
      }
      throw err;
    } finally {
      clearTimeout(timeout);
    }
  }
}
