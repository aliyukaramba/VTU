"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, CircleAlert, RefreshCw, SearchX } from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { formatNaira } from "@/lib/wallet/money";
import { ErrorText, Pill, TextField } from "./ui";
import { safeFetch, friendlyError } from "@/lib/errors/client";

type Result =
  | { outcome: "DELIVERED"; message: string }
  | { outcome: "FAILED_REFUNDED"; message: string; refundedKobo: number }
  | { outcome: "STILL_PENDING"; message: string; escalated: boolean }
  | { outcome: "NOT_FOUND"; message: string; escalated: boolean }
  | { outcome: "PROVIDER_ERROR"; message: string }
  | { outcome: "NOT_ELIGIBLE"; message: string };

function describe(r: Result): { tone: "ok" | "warn" | "danger"; text: string } {
  switch (r.outcome) {
    case "DELIVERED":
      return { tone: "ok", text: "The provider confirms this was delivered. Marked successful, no refund needed." };
    case "FAILED_REFUNDED":
      return { tone: "ok", text: `The provider confirms this failed. ${formatNaira(r.refundedKobo)} was refunded to the customer's wallet.` };
    case "STILL_PENDING":
      return { tone: "warn", text: `The provider is still processing this${r.message ? `: ${r.message}` : "."}${r.escalated ? " It has been flagged in Risk for review." : ""}` };
    case "NOT_FOUND":
      return {
        tone: "warn",
        text: `The provider has no record of this purchase, so it probably never reached them.${r.escalated ? " It has been flagged in Risk for review." : ""} Check the provider's own dashboard, then refund it or mark it delivered below.`,
      };
    case "PROVIDER_ERROR":
      return { tone: "danger", text: `Couldn't reach the provider: ${r.message}` };
    case "NOT_ELIGIBLE":
      return { tone: "danger", text: r.message };
  }
}

export function StuckTransactionPanel({
  transactionId,
  ageLabel,
  requeries,
  escalated,
  canResolve,
}: {
  transactionId: string;
  ageLabel: string;
  requeries: number;
  escalated: boolean;
  canResolve: boolean;
}) {
  const router = useRouter();
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [marking, setMarking] = useState(false);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  async function requery() {
    setChecking(true);
    setError(null);
    setResult(null);
    const res = await safeFetch(`/api/admin/transactions/${transactionId}/requery`, { method: "POST" });
    const data = await res.json().catch(() => ({}));
    setChecking(false);
    if (data.result) setResult(data.result as Result);
    else setError(friendlyError(res.status, data, "Couldn't requery this transaction."));
    if (res.ok) router.refresh();
  }

  async function markDelivered() {
    if (reason.trim().length < 5) return setError("Enter a reason (at least 5 characters).");
    setSaving(true);
    setError(null);
    const res = await safeFetch(`/api/admin/transactions/${transactionId}/mark-delivered`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason }),
    });
    const data = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) return setError(friendlyError(res.status, data, "Couldn't mark this as delivered."));
    router.refresh();
  }

  const shown = result ? describe(result) : null;
  const Icon = shown?.tone === "ok" ? CheckCircle2 : result?.outcome === "NOT_FOUND" ? SearchX : CircleAlert;

  return (
    <GlassCard className="flex flex-col gap-4 border-warn/40">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[14px] font-semibold">Stuck: waiting on the provider</p>
          <p className="mt-0.5 text-[12px] text-ink-muted">
            The customer was charged but the provider hasn&apos;t confirmed the outcome. Open for {ageLabel}, checked {requeries} time{requeries === 1 ? "" : "s"}.
          </p>
        </div>
        {escalated && <Pill tone="warn">Flagged</Pill>}
      </div>

      {canResolve ? (
        <>
          <Button variant="primary" fullWidth onClick={requery} disabled={checking}>
            <RefreshCw size={16} className={checking ? "animate-spin" : ""} />
            {checking ? "Asking the provider…" : "Requery with provider"}
          </Button>

          {shown && (
            <div
              role="status"
              className={`flex gap-2.5 rounded-tile px-3 py-2.5 text-[13px] ${
                shown.tone === "ok" ? "bg-emerald-soft text-emerald" : shown.tone === "warn" ? "bg-warn-soft text-warn" : "bg-danger-soft text-danger"
              }`}
            >
              <Icon size={18} className="mt-0.5 shrink-0" />
              <p>{shown.text}</p>
            </div>
          )}

          <div className="border-t border-border pt-4">
            {!marking ? (
              <>
                <Button variant="secondary" fullWidth onClick={() => setMarking(true)}>
                  I confirmed it was delivered
                </Button>
                <p className="mt-2 text-[12px] text-ink-faint">Use this only after checking the provider&apos;s own records. No refund is made.</p>
              </>
            ) : (
              <div className="flex flex-col gap-3 rounded-tile border border-border-strong p-3">
                <p className="text-[13px]">This closes the transaction as successful on your word. The customer is not refunded.</p>
                <TextField aria-label="Reason" autoFocus value={reason} onChange={(e) => setReason(e.target.value)} placeholder="How did you confirm it? (audit log)" />
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="primary" fullWidth className="!py-2.5 !text-[14px]" onClick={markDelivered} disabled={saving}>
                    {saving ? "Saving…" : "Mark delivered"}
                  </Button>
                  <Button
                    variant="secondary"
                    fullWidth
                    className="!py-2.5 !text-[14px]"
                    onClick={() => {
                      setMarking(false);
                      setReason("");
                      setError(null);
                    }}
                    disabled={saving}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            )}
          </div>
          {error && <ErrorText>{error}</ErrorText>}
        </>
      ) : (
        <p className="text-[12px] text-ink-faint">You can view this, but resolving it needs the refunds permission.</p>
      )}
    </GlassCard>
  );
}
