import axios, { AxiosError, AxiosHeaders } from "axios";
import { toApiError, ApiError } from "@/api/errors";
import { NETWORK_MESSAGE, SESSION_EXPIRED_MESSAGE } from "@/constants/messages";

function axiosErr(status: number | null, data: unknown, code?: string): AxiosError {
  const err = new AxiosError("boom", code ?? "ERR", undefined, undefined, status === null ? undefined : ({ status, data, headers: new AxiosHeaders(), statusText: "", config: { headers: new AxiosHeaders() } } as never));
  return err;
}

describe("toApiError", () => {
  it("uses the server's customer-safe message", () => {
    const e = toApiError(axiosErr(402, { error: "Your wallet balance is too low for this." }));
    expect(e.message).toBe("Your wallet balance is too low for this.");
    expect(e.status).toBe(402);
  });

  it("carries the TWO_FACTOR_REQUIRED code for sign-in", () => {
    const e = toApiError(axiosErr(401, { error: "Enter the code.", code: "TWO_FACTOR_REQUIRED" }));
    expect(e.code).toBe("TWO_FACTOR_REQUIRED");
  });

  it("maps no-response errors to a network error", () => {
    const e = toApiError(axiosErr(null, undefined, "ERR_NETWORK"));
    expect(e.isNetwork).toBe(true);
    expect(e.message).toBe(NETWORK_MESSAGE);
  });

  it("maps timeouts to TIMEOUT and a network-style error", () => {
    const e = toApiError(axiosErr(null, undefined, "ECONNABORTED"));
    expect(e.code).toBe("TIMEOUT");
    expect(e.isNetwork).toBe(true);
  });

  it("uses the session message for an unexplained 401", () => {
    expect(toApiError(axiosErr(401, {})).message).toBe(SESSION_EXPIRED_MESSAGE);
  });

  it("never exposes raw error text for a 500", () => {
    const e = toApiError(axiosErr(500, { error: "stack trace here" }));
    expect(e.message).not.toContain("stack");
  });

  it("passes an ApiError through unchanged", () => {
    const original = new ApiError("x", 400);
    expect(toApiError(original)).toBe(original);
  });

  it("is an axios error check target", () => {
    expect(axios.isAxiosError(axiosErr(400, {}))).toBe(true);
  });
});
