import { describe, expect, it } from "vitest";
import crypto from "crypto";
import { PaystackProvider } from "./provider";

const SECRET = process.env.PAYSTACK_SECRET_KEY as string;

function sign(body: string): string {
  return crypto.createHmac("sha512", SECRET).update(body).digest("hex");
}

describe("PaystackProvider.verifyWebhookSignature", () => {
  it("accepts a correctly signed payload", () => {
    const provider = new PaystackProvider();
    const body = JSON.stringify({ event: "charge.success", data: { reference: "abc123" } });
    const signature = sign(body);

    const result = provider.verifyWebhookSignature(body, signature);
    expect(result.valid).toBe(true);
    expect(result.event).toEqual({ event: "charge.success", data: { reference: "abc123" } });
  });

  it("rejects a payload with the wrong signature", () => {
    const provider = new PaystackProvider();
    const body = JSON.stringify({ event: "charge.success", data: { reference: "abc123" } });

    const result = provider.verifyWebhookSignature(body, "0".repeat(128));
    expect(result.valid).toBe(false);
  });

  it("rejects a tampered body even with the original signature", () => {
    const provider = new PaystackProvider();
    const originalBody = JSON.stringify({ event: "charge.success", data: { reference: "abc123", amount: 1000 } });
    const signature = sign(originalBody);

    const tamperedBody = JSON.stringify({ event: "charge.success", data: { reference: "abc123", amount: 999999 } });
    const result = provider.verifyWebhookSignature(tamperedBody, signature);
    expect(result.valid).toBe(false);
  });

  it("rejects when no signature header is present", () => {
    const provider = new PaystackProvider();
    const result = provider.verifyWebhookSignature("{}", null);
    expect(result.valid).toBe(false);
  });
});
