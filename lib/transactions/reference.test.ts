import { describe, expect, it } from "vitest";
import { generateClientReference, generateProviderIdempotencyKey, ledgerReferenceForTransaction } from "./reference";

describe("generateClientReference", () => {
  it("prefixes the reference and produces unique values", () => {
    const a = generateClientReference("DATA");
    const b = generateClientReference("DATA");
    expect(a).toMatch(/^DATA-/);
    expect(a).not.toBe(b);
  });
});

describe("generateProviderIdempotencyKey", () => {
  it("is deterministic for the same scope and transaction id", () => {
    const a = generateProviderIdempotencyKey("data", "txn123");
    const b = generateProviderIdempotencyKey("data", "txn123");
    expect(a).toBe(b);
    expect(a).toBe("data-txn123");
  });

  it("differs across transaction ids", () => {
    const a = generateProviderIdempotencyKey("data", "txn123");
    const b = generateProviderIdempotencyKey("data", "txn456");
    expect(a).not.toBe(b);
  });
});

describe("ledgerReferenceForTransaction", () => {
  it("is unique per (transactionId, leg) pair", () => {
    const debit = ledgerReferenceForTransaction("txn1", "debit");
    const refund = ledgerReferenceForTransaction("txn1", "refund");
    expect(debit).not.toBe(refund);
    expect(debit).toBe("txn-txn1-debit");
  });
});
