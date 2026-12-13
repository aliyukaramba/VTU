import { createElement, Fragment, useCallback, useState } from "react";
import { useRouter } from "expo-router";
import { toApiError } from "@/api/errors";
import { useToast } from "@/components/Toast";
import { PinModal } from "@/components/PinModal";
import { ConfirmModal } from "@/components/ConfirmModal";
import { useInvalidateAfterMoney, useMe } from "@/query/hooks";
import { purchaseOutcome } from "@/utils/purchase";
import { useSubmitGuard } from "./useSubmitGuard";
import type { PurchaseResponse } from "@/types/api";

type Perform = (transactionPin?: string) => Promise<PurchaseResponse>;

/**
 * The one place money-moving purchases happen on the device.
 *  1. Confirmation dialog with the exact summary.
 *  2. If the user has set a transaction PIN, it is asked for on the PIN keypad before paying.
 *  3. Single submission (guarded against double taps). Never retried automatically.
 *  4. Success is shown ONLY for server status SUCCESS. Failed and pending get their own messages.
 *  5. A network drop mid-request means we don't know if money moved, so we say so and send the
 *     user to history rather than claiming either outcome.
 * Use `pinModal` once in the screen's JSX.
 */
export function usePurchase() {
  const toast = useToast();
  const router = useRouter();
  const invalidate = useInvalidateAfterMoney();
  const me = useMe();
  const hasPin = me.data?.account?.hasTransactionPin === true;
  const { submitting, run } = useSubmitGuard();
  const [pending, setPending] = useState<Perform | null>(null);
  const [pinError, setPinError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<{ summary: string; perform: Perform } | null>(null);

  const execute = useCallback(
    (perform: Perform, transactionPin?: string) =>
      run(async () => {
        try {
          const res = await perform(transactionPin);
          setPending(null);
          setPinError(null);
          await invalidate();
          const outcome = purchaseOutcome(res);
          if (outcome === "success") toast.show("Purchase successful.", "success");
          else if (outcome === "failed") {
            const base = res.message || "That purchase didn't go through. Your wallet has not been charged.";
            toast.show(res.reason ? `${base} Reason: ${res.reason}` : base, "error");
          }
          else toast.show(res.message || "We're confirming this purchase. Your wallet is only charged once we know the outcome.", "info");
          router.replace(`/transactions/${res.transactionId}`);
        } catch (err) {
          const e = toApiError(err);
          // A wrong PIN keeps the keypad open so the user can try again. Nothing was charged.
          if (transactionPin !== undefined && e.status === 401) {
            setPinError(e.message);
            return;
          }
          setPending(null);
          setPinError(null);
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
    [invalidate, router, run, toast]
  );

  const submit = useCallback(
    (summary: string, perform: Perform) => setConfirming({ summary, perform }),
    []
  );

  const confirmEl = createElement(ConfirmModal, {
    visible: confirming !== null,
    summary: confirming?.summary ?? "",
    onCancel: () => setConfirming(null),
    onConfirm: () => {
      const req = confirming;
      setConfirming(null);
      if (!req) return;
      if (hasPin) {
        setPinError(null);
        setPending(() => req.perform);
      } else {
        execute(req.perform);
      }
    },
  });

  const pinEl = createElement(PinModal, {
    visible: pending !== null,
    busy: submitting,
    error: pinError,
    onCancel: () => {
      setPending(null);
      setPinError(null);
    },
    onSubmit: (pin: string) => {
      if (pending) execute(pending, pin);
    },
  });

  const pinModal = createElement(Fragment, null, confirmEl, pinEl);

  return { submitting, submit, pinModal };
}
