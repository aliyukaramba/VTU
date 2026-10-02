import { describe, expect, it } from "vitest";
import { ESCALATE_AFTER_REQUERIES, looksLikeNotFound, shouldEscalate } from "./rules";

describe("shouldEscalate", () => {
  it("waits until the threshold is reached", () => {
    expect(shouldEscalate(ESCALATE_AFTER_REQUERIES - 1, false)).toBe(false);
    expect(shouldEscalate(ESCALATE_AFTER_REQUERIES, false)).toBe(true);
  });

  it("never escalates the same transaction twice", () => {
    expect(shouldEscalate(ESCALATE_AFTER_REQUERIES + 10, true)).toBe(false);
  });
});

describe("looksLikeNotFound", () => {
  it("treats HTTP 404 as not found", () => {
    expect(looksLikeNotFound({ httpStatus: 404 })).toBe(true);
  });

  it("recognises a not-found message on an UNKNOWN state", () => {
    expect(looksLikeNotFound({ state: "UNKNOWN", message: "Transaction not found" })).toBe(true);
    expect(looksLikeNotFound({ state: "UNKNOWN", message: "No record for this reference" })).toBe(true);
  });

  it("does not misread a real provider state as not found", () => {
    expect(looksLikeNotFound({ state: "PENDING", message: "not found yet, still processing" })).toBe(false);
    expect(looksLikeNotFound({ state: "FAILED", message: "Transaction not found in network" })).toBe(false);
  });

  it("ignores unrelated unknown messages", () => {
    expect(looksLikeNotFound({ state: "UNKNOWN", message: "Provider busy" })).toBe(false);
  });
});
