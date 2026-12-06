import type { PurchaseResponse, TransactionStatus } from "@/types/api";

/**
 * Maps a purchase response to what the UI may claim. The rule is strict:
 * a purchase is shown as successful ONLY when the server says SUCCESS.
 * An HTTP 200 with status FAILED is a failure, and 202 / pending states are "confirming".
 */
export type PurchaseOutcome = "success" | "failed" | "pending";

export function purchaseOutcome(res: Pick<PurchaseResponse, "status">): PurchaseOutcome {
  const status: TransactionStatus = res.status;
  if (status === "SUCCESS") return "success";
  if (status === "FAILED" || status === "REFUNDED" || status === "CANCELLED") return "failed";
  return "pending";
}
