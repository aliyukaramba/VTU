import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const envMock = vi.hoisted(() => ({
  NODE_ENV: "production",
  SMS_PROVIDER_API_KEY: "key-123",
  SMS_SENDER_ID: "Acme",
  SMS_BASE_URL: "https://v3.api.termii.com/",
  SMS_CHANNEL: "dnd",
  RESEND_API_KEY: undefined,
  EMAIL_FROM: undefined,
}));
vi.mock("@/lib/env", () => ({ env: envMock }));

import { DeliveryFailedError, DeliveryNotConfiguredError, sendSmsCode } from "./delivery";

const fetchMock = vi.fn();

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset();
  envMock.SMS_PROVIDER_API_KEY = "key-123";
  envMock.SMS_SENDER_ID = "Acme";
  envMock.SMS_CHANNEL = "dnd";
});
afterEach(() => vi.unstubAllGlobals());

const ok = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

describe("sendSmsCode (Termii)", () => {
  it("posts to the account's own base URL with the documented fields", async () => {
    fetchMock.mockResolvedValue(ok({ code: "ok", message: "Successfully Sent" }));
    await sendSmsCode("+2348012345678", "123456");

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("https://v3.api.termii.com/api/sms/send");
    const body = JSON.parse(init.body);
    expect(body).toMatchObject({ to: "2348012345678", from: "Acme", type: "plain", channel: "dnd", api_key: "key-123" });
    expect(body.sms).toContain("123456");
  });

  it("uses the generic route only when told to", async () => {
    envMock.SMS_CHANNEL = "generic";
    fetchMock.mockResolvedValue(ok({ code: "ok" }));
    await sendSmsCode("+2348012345678", "123456");
    expect(JSON.parse(fetchMock.mock.calls[0]![1].body).channel).toBe("generic");
  });

  it("reports a provider refusal even when the HTTP status is 200", async () => {
    fetchMock.mockResolvedValue(ok({ code: "error", message: "Sender ID not approved" }));
    await expect(sendSmsCode("+2348012345678", "123456")).rejects.toBeInstanceOf(DeliveryFailedError);
  });

  it("reports an HTTP error", async () => {
    fetchMock.mockResolvedValue(ok({ message: "Invalid API key" }, 401));
    await expect(sendSmsCode("+2348012345678", "123456")).rejects.toBeInstanceOf(DeliveryFailedError);
  });

  it("reports a dropped connection as a delivery failure", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    await expect(sendSmsCode("+2348012345678", "123456")).rejects.toBeInstanceOf(DeliveryFailedError);
  });

  it("says SMS isn't configured, instead of pretending, when the key or sender ID is missing in production", async () => {
    envMock.SMS_SENDER_ID = undefined as unknown as string;
    await expect(sendSmsCode("+2348012345678", "123456")).rejects.toBeInstanceOf(DeliveryNotConfiguredError);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
