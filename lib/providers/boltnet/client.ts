import { env } from "@/lib/env";
import { ProviderHttpError, ProviderTimeoutError } from "@/lib/providers/errors";

/**
 * Thin wrapper around Boltnet's REST API (https://api.boltnet.com.ng). Only the documented endpoints:
 *   POST /api/data/                          purchase a data bundle
 *   POST /api/transaction/get-by-request-id  look up a purchase by our request_id (requires the token)
 * Auth: `Authorization: Bearer <BOLTNET_API_KEY>` on every request.
 *
 * Boltnet network IDs: 1=MTN, 2=AIRTEL, 3=GLO, 4=9MOBILE (different from SmartTeck; see mapping.ts).
 */

export interface BoltnetDataPurchaseRequest {
  network: 1 | 2 | 3 | 4;
  /** 10–13 digits. */
  mobile_number: string;
  plan: number;
  /** Boltnet's field name has a capital P; keep it exactly. */
  Ported_number: boolean;
  /** Our reference (1–128 chars). Re-posting the same request_id returns the existing transaction, never a second debit. */
  request_id: string;
}

interface BoltnetClientOptions {
  baseUrl?: string;
  apiKey?: string;
  timeoutMs?: number;
}

/**
 * Status codes Boltnet documents as definite rejections: nothing was delivered or charged, so the adapter
 * can report them as FAILED (which refunds). Anything else that is not 2xx is not safe to treat as a failure.
 */
const PURCHASE_REJECTION_STATUSES = [400, 403, 404, 422];

export class BoltnetClient {
  private readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly timeoutMs: number;

  constructor(opts: BoltnetClientOptions = {}) {
    this.baseUrl = (opts.baseUrl ?? env.BOLTNET_API_BASE_URL).replace(/\/+$/, "");
    this.apiKey = opts.apiKey ?? env.BOLTNET_API_KEY;
    this.timeoutMs = opts.timeoutMs ?? env.BOLTNET_REQUEST_TIMEOUT_MS;
  }

  /** Returns the 2xx body, or a documented rejection (400/403/404/422) for the adapter to classify. */
  async purchaseData(
    payload: BoltnetDataPurchaseRequest
  ): Promise<{ httpStatus: number; body: unknown }> {
    return this.request("POST", "/api/data/", payload, [...PURCHASE_REJECTION_STATUSES]);
  }

  /** Looking up a request_id: only 2xx is returned. A 404 throws ProviderHttpError so reconciliation sees "not found". */
  async getTransactionByRequestId(requestId: string): Promise<{ httpStatus: number; body: unknown }> {
    return this.request("POST", "/api/transaction/get-by-request-id", { request_id: requestId }, []);
  }

  private async request(
    method: "POST",
    path: string,
    body: unknown,
    acceptedNonSuccess: number[]
  ): Promise<{ httpStatus: number; body: unknown }> {
    if (!this.apiKey) {
      throw new Error("BOLTNET_API_KEY is not set. Add it to the environment before using Boltnet.");
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const res = await fetch(`${this.baseUrl}${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      const text = await res.text();
      let parsed: unknown = undefined;
      try {
        parsed = text ? JSON.parse(text) : undefined;
      } catch {
        // Non-JSON body: kept as raw text in the error below so nothing is lost.
      }

      if ((res.status >= 200 && res.status < 300) || acceptedNonSuccess.includes(res.status)) {
        return { httpStatus: res.status, body: parsed ?? {} };
      }

      const message =
        (parsed as { message?: string; error?: string } | undefined)?.message ||
        (parsed as { error?: string } | undefined)?.error ||
        text ||
        res.statusText;
      throw new ProviderHttpError("BOLTNET", res.status, message, parsed ?? text);
    } catch (err) {
      if (err instanceof ProviderHttpError) throw err;
      if (err instanceof Error && err.name === "AbortError") {
        throw new ProviderTimeoutError("BOLTNET", path);
      }
      throw err;
    } finally {
      clearTimeout(timeout);
    }
  }
}
