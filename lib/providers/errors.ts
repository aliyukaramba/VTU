/**
 * Thrown when a provider call did not complete within the configured
 * timeout. CRITICALLY: this does NOT mean the purchase failed — the
 * provider may have processed it and we simply didn't get the
 * response. Callers must treat this as "unknown, go reconcile" (spec
 * §6), never as "failed, safe to retry."
 */
export class ProviderTimeoutError extends Error {
  constructor(public readonly provider: string, public readonly clientReference: string) {
    super(`${provider} request timed out for reference ${clientReference}`);
    this.name = "ProviderTimeoutError";
  }
}

/** Provider returned a well-formed error response (4xx/5xx with a body we understood). */
export class ProviderHttpError extends Error {
  constructor(
    public readonly provider: string,
    public readonly httpStatus: number,
    public readonly providerMessage: string,
    public readonly raw: unknown
  ) {
    super(`${provider} returned HTTP ${httpStatus}: ${providerMessage}`);
    this.name = "ProviderHttpError";
  }
}

/** We sent the provider something it rejected as malformed (bad plan id, bad number format). */
export class ProviderValidationError extends Error {
  constructor(public readonly provider: string, message: string) {
    super(message);
    this.name = "ProviderValidationError";
  }
}

/** The provider's response didn't match the shape our client expects — treat as UNKNOWN, not FAILED. */
export class ProviderResponseParseError extends Error {
  constructor(public readonly provider: string, public readonly raw: unknown) {
    super(`${provider} returned a response in an unexpected shape`);
    this.name = "ProviderResponseParseError";
  }
}
