import { purchaseOutcome } from "@/utils/purchase";

/**
 * Business rule: the app must never show success unless the server said SUCCESS.
 * The data-purchase route returns HTTP 200 for FAILED, so status is the only reliable signal.
 */
describe("purchaseOutcome", () => {
  it("is success only for SUCCESS", () => {
    expect(purchaseOutcome({ status: "SUCCESS" })).toBe("success");
  });

  it.each(["FAILED", "REFUNDED", "CANCELLED"] as const)("treats %s as failed", (status) => {
    expect(purchaseOutcome({ status })).toBe("failed");
  });

  it.each(["PENDING", "PROCESSING", "PENDING_RECONCILIATION"] as const)("treats %s as pending, not success", (status) => {
    expect(purchaseOutcome({ status })).toBe("pending");
  });
});
