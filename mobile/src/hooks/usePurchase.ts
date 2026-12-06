import { useCallback } from "react";
import { Alert } from "react-native";
import { useRouter } from "expo-router";
import { toApiError } from "@/api/errors";
import { useToast } from "@/components/Toast";
import { useInvalidateAfterMoney } from "@/query/hooks";
import { purchaseOutcome } from "@/utils/purchase";
import { useSubmitGuard } from "./useSubmitGuard";
import type { PurchaseResponse } from "@/types/api";

/**
 * The one place money-moving purchases happen on the device.
 *  1. Confirmation dialog with the exact summary.
 *  2. Single submission (guarded against double taps). Never retried automatically.
 *  3. Success is shown ONLY for server status SUCCESS. Failed and pending get their own messages.
 *  4. A network drop mid-request means we don't know if money moved, so we say so and send the
 *     user to history rather than claiming either outcome.
 */
export function usePurchase() {
  const toast = useToast();
  const router = useRouter();
  const invalidate = useInvalidateAfterMoney();
  const { submitting, run } = useSubmitGuard();

  const submit = useCallback(
    (summary: string, perform: () => Promise<PurchaseResponse>) => {
      Alert.alert("Confirm purchase", summary, [
        { text: "Cancel", style: "cancel" },
        {
          text: "Pay now",
          onPress: () =>
            run(async () => {
              try {
                const res = await perform();
                await invalidate();
                const outcome = purchaseOutcome(res);
                if (outcome === "success") toast.show("Purchase successful.", "success");
                else if (outcome === "failed") toast.show(res.message || "That purchase didn't go through. Your wallet has not been charged.", "error");
                else toast.show(res.message || "We're confirming this purchase. Your wallet is only charged once we know the outcome.", "info");
                router.replace(`/transactions/${res.transactionId}`);
              } catch (err) {
                const e = toApiError(err);
                await invalidate();
                if (e.isNetwork || e.code === "TIMEOUT") {
                  toast.show("The connection dropped before we heard back. Check your history before trying again.", "error");
                  router.replace("/(tabs)/transactions");
                } else {
                  // The server answered with a refusal (e.g. insufficient funds). Nothing was charged; stay on the form.
                  toast.show(e.message, "error");
                }
              }
            }),
        },
      ]);
    },
    [invalidate, router, run, toast]
  );

  return { submitting, submit };
}
