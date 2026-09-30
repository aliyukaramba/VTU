import { env } from "@/lib/env";
import { ProviderHttpError, ProviderTimeoutError } from "@/lib/providers/errors";

/**
 * Thin wrapper around Amigo's documented Data API
 * (https://amigo.ng/developers.html). This file must stay a faithful
 * mirror of what Amigo actually documents — do NOT add endpoints here
 * that aren't in their docs; see AmigoProvider (provider.ts) for how
 * this is mapped onto the generic VTUProvider interface.
 *
 * Amigo network codes: 1=MTN, 2=Glo, 3=9mobile, 4=Airtel.
 */

export interface AmigoDataPurchaseRequest {
  network: 1 | 2 | 3 | 4;
  mobile_number: string;
  plan: number | string;
  Ported_number: boolean;
  reference: string;
}

export interface AmigoDataPurchaseResponse {
  // Amigo's documented response includes amigo reference, client
  // reference, network, plan, amount charged, status, and a provider
  // message — field names below are our best-effort mapping of that
  // description and MUST be verified against a live sandbox response
  // before this goes anywhere near production (see README "Before you
  // go live").
  reference?: string; // Amigo's own reference
  client_reference?: string;
  network?: number;
  plan?: number | string;
  amount_charged?: number; // assumed naira, not kobo — verify against sandbox
  status?: string; // e.g. "delivered" | "failed" | "pending"
  message?: string;
  [key: string]: unknown;
}

export interface AmigoWalletResponse {
  balance?: number; // assumed naira — verify against sandbox
  [key: string]: unknown;
}

export interface AmigoStatusResponse {
  reference?: string;
  client_reference?: string;
  status?: string;
  message?: string;
  [key: string]: unknown;
}

export interface AmigoPlan {
  id: number | string;
  network?: number;
  name?: string;
  capacity?: string;
  validity?: string;
  price?: number; // assumed naira — verify against sandbox
  [key: string]: unknown;
}

interface AmigoClientOptions {
  baseUrl?: string;
  apiKey?: string;
  timeoutMs?: number;
}

export class AmigoClient {
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly timeoutMs: number;

  constructor(opts: AmigoClientOptions = {}) {
    this.baseUrl = opts.baseUrl ?? env.AMIGO_API_BASE_URL;
    this.apiKey = opts.apiKey ?? env.AMIGO_API_KEY;
    this.timeoutMs = opts.timeoutMs ?? env.AMIGO_REQUEST_TIMEOUT_MS;
  }

  async getPlans(): Promise<AmigoPlan[]> {
    const res = await this.request<{ plans?: AmigoPlan[] } | AmigoPlan[]>("GET", "/data/plans/");
    return Array.isArray(res) ? res : res.plans ?? [];
  }

  async getWalletBalance(): Promise<AmigoWalletResponse> {
    return this.request<AmigoWalletResponse>("GET", "/wallet/");
  }

  async purchaseData(
    payload: AmigoDataPurchaseRequest,
    idempotencyKey: string
  ): Promise<AmigoDataPurchaseResponse> {
    return this.request<AmigoDataPurchaseResponse>("POST", "/data/", payload, idempotencyKey);
  }

  async getTransactionStatusByReference(amigoReference: string): Promise<AmigoStatusResponse> {
    return this.request<AmigoStatusResponse>(
      "GET",
      `/data/status/?ref=${encodeURIComponent(amigoReference)}`
    );
  }

  async getTransactionStatusByClientReference(clientReference: string): Promise<AmigoStatusResponse> {
    return this.request<AmigoStatusResponse>(
      "GET",
      `/data/status/?client_ref=${encodeURIComponent(clientReference)}`
    );
  }

  private async request<T>(
    method: "GET" | "POST",
    path: string,
    body?: unknown,
    idempotencyKey?: string
  ): Promise<T> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs);

    const headers: Record<string, string> = {
      Authorization: `Bearer ${this.apiKey}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    };
    if (idempotencyKey) {
      headers["Idempotency-Key"] = idempotencyKey;
    }

    try {
      const res = await fetch(`${this.baseUrl}${path}`, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });

      const text = await res.text();
      let parsed: unknown = undefined;
      try {
        parsed = text ? JSON.parse(text) : undefined;
      } catch {
        // Non-JSON response — fall through, ProviderHttpError below
        // will carry the raw text so nothing is silently lost.
      }

      if (!res.ok) {
        const message =
          (parsed as { message?: string } | undefined)?.message || text || res.statusText;
        throw new ProviderHttpError("AMIGO", res.status, message, parsed ?? text);
      }

      return (parsed ?? {}) as T;
    } catch (err) {
      if (err instanceof ProviderHttpError) throw err;
      if ((err as Error)?.name === "AbortError") {
        throw new ProviderTimeoutError("AMIGO", idempotencyKey ?? path);
      }
      throw err;
    } finally {
      clearTimeout(timeout);
    }
  }
}
