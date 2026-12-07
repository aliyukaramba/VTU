import { describe, expect, it } from "vitest";
import { createHmac } from "node:crypto";
import { verifySmartteckSignature } from "./webhook";

const secret = "test-smartteck-webhook-secret";
const body = JSON.stringify({ event: "transaction.success", data: { reference: "DT1" } });
const now = Date.UTC(2026, 11, 7, 10, 0, 0);

function sign(timestamp: string, raw: string) {
  return `sha256=${createHmac("sha256", secret).update(`${timestamp}.${raw}`).digest("hex")}`;
}

describe("SmartTeck webhook signature", () => {
  const ts = String(Math.floor(now / 1000));

  it("accepts a correctly signed, fresh request", () => {
    expect(verifySmartteckSignature({ rawBody: body, timestamp: ts, signature: sign(ts, body), secret, nowMs: now })).toBe(true);
  });

  it("rejects a tampered body", () => {
    expect(
      verifySmartteckSignature({ rawBody: body + " ", timestamp: ts, signature: sign(ts, body), secret, nowMs: now })
    ).toBe(false);
  });

  it("rejects a request older than the tolerance", () => {
    const old = String(Math.floor(now / 1000) - 600);
    expect(verifySmartteckSignature({ rawBody: body, timestamp: old, signature: sign(old, body), secret, nowMs: now })).toBe(false);
  });
});
