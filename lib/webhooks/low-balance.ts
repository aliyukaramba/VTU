import { getWalletBalance } from "@/lib/wallet/service";
import { getSettings } from "@/lib/settings/service";
import { dispatchWebhookEvent } from "./dispatch";
import { TtlCache } from "@/lib/cache/ttl-cache";

/**
 * Best-effort debounce so a business near the threshold doesn't get a
 * webhook on every single purchase: once fired, suppressed for 6 hours
 * per business. This is an in-memory, per-instance cache — on a
 * multi-instance deployment a business could get one extra notification
 * per warm instance, not one per purchase. That tradeoff is fine for a
 * "heads up, you're low" notice; it would NOT be fine for anything
 * that gates money movement, which this does not.
 */
const debounce = new TtlCache<true>(6 * 60 * 60_000);

/**
 * Call AFTER a B2B purchase completes (success or not — a failed
 * purchase still reveals the balance). Never throws: a notification
 * failure must not affect the purchase response.
 */
export async function checkLowBalanceAndNotify(businessId: string, walletId: string): Promise<void> {
  try {
    const [{ limits }, wallet] = await Promise.all([getSettings(), getWalletBalance(walletId)]);
    if (wallet.spendableKobo >= limits.lowBalanceThresholdKobo) return;
    if (debounce.get(businessId)) return;

    debounce.set(businessId, true);
    await dispatchWebhookEvent(businessId, "wallet.low_balance", {
      walletId,
      balanceKobo: wallet.spendableKobo,
      thresholdKobo: limits.lowBalanceThresholdKobo,
    });
  } catch (err) {
    console.error("[low-balance] check failed", err);
  }
}
