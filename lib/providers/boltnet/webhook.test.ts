import { describe, expect, it } from "vitest";
import { isPurchaseEvent, tokenMatches } from "./webhook";

describe("tokenMatches", () => {
  const secret = "a-long-random-webhook-secret";
  it("accepts the exact token", () => expect(tokenMatches(secret, secret)).toBe(true));
  it("rejects a wrong or missing token", () => {
    expect(tokenMatches("wrong-token-value-here", secret)).toBe(false);
    expect(tokenMatches(null, secret)).toBe(false);
  });
  it("rejects everything when no secret is configured", () => {
    expect(tokenMatches("anything", undefined)).toBe(false);
    expect(tokenMatches("", undefined)).toBe(false);
  });
  it("rejects a token of a different length without throwing", () => {
    expect(tokenMatches("short", secret)).toBe(false);
  });
});

describe("isPurchaseEvent", () => {
  it("treats successful and failed purchase events as relevant", () => {
    expect(isPurchaseEvent({ Status: "successful" })).toBe(true);
    expect(isPurchaseEvent({ transaction_status: "failed" })).toBe(true);
    expect(isPurchaseEvent({ event: "Transaction successful" })).toBe(true);
  });
  it("ignores balance updates and unknown events", () => {
    expect(isPurchaseEvent({ event: "balance updated" })).toBe(false);
    expect(isPurchaseEvent({ amount: "1000" })).toBe(false);
  });
});
