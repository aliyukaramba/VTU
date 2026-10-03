"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { clsx } from "clsx";
import { Minus, Plus } from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { formatNaira, nairaToKobo } from "@/lib/wallet/money";
import { ErrorText, TextField } from "./ui";
import { safeFetch, friendlyError } from "@/lib/errors/client";

const MAX_NAIRA = 500_000; // keep in step with MAX_ADJUSTMENT_KOBO on the server

export function WalletAdjustForm({
  ownerType,
  ownerId,
  balanceKobo,
  isFrozen,
}: {
  ownerType: "USER" | "BUSINESS";
  ownerId: string;
  balanceKobo: number;
  isFrozen: boolean;
}) {
  const router = useRouter();
  // One key per submission attempt. A double-tap or network retry reuses it,
  // so the server applies the adjustment at most once.
  const keyRef = useRef<string>(crypto.randomUUID());
  const [direction, setDirection] = useState<"CREDIT" | "DEBIT">("CREDIT");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [step, setStep] = useState<"edit" | "confirm">("edit");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const n = Number(amount);
  const validAmount = amount !== "" && Number.isFinite(n) && n > 0 && Math.round(n * 100) / 100 === n && n <= MAX_NAIRA;
  const amountKobo = validAmount ? nairaToKobo(n) : 0;
  const after = direction === "CREDIT" ? balanceKobo + amountKobo : balanceKobo - amountKobo;

  function review() {
    setError(null);
    setDone(null);
    if (!validAmount) return setError(`Enter an amount between ₦0.01 and ${formatNaira(MAX_NAIRA * 100)}, with at most 2 decimals.`);
    if (reason.trim().length < 5) return setError("Enter a reason (at least 5 characters).");
    if (direction === "DEBIT" && amountKobo > balanceKobo) return setError(`The wallet only has ${formatNaira(balanceKobo)}.`);
    setStep("confirm");
  }

  async function submit() {
    setLoading(true);
    setError(null);
    const res = await safeFetch("/api/admin/wallet-adjustments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ownerType, ownerId, direction, amountNaira: n, reason, idempotencyKey: keyRef.current }),
    });
    const data = await res.json().catch(() => ({}));
    setLoading(false);
    if (!res.ok) {
      setStep("edit");
      const detail = data.details ? ` ${Object.values(data.details).flat().join(" ")}` : "";
      // 409 means it was applied already or can't be applied; either way a fresh key is only safe after the admin has re-checked.
      return setError(`${friendlyError(res.status, data, "Couldn't apply this adjustment.")}${detail}`);
    }
    keyRef.current = crypto.randomUUID();
    setDone(`${direction === "CREDIT" ? "Credited" : "Debited"} ${formatNaira(amountKobo)}. New balance ${formatNaira(data.balanceAfterKobo)}.`);
    setAmount("");
    setReason("");
    setStep("edit");
    router.refresh();
  }

  if (isFrozen) {
    return (
      <GlassCard>
        <p className="text-[14px] font-semibold">Adjust wallet</p>
        <p className="mt-1 text-[13px] text-ink-muted">This wallet is frozen. Unfreeze it first, then make the adjustment.</p>
      </GlassCard>
    );
  }

  return (
    <GlassCard className="flex flex-col gap-4">
      <div>
        <p className="text-[14px] font-semibold">Adjust wallet</p>
        <p className="text-[12px] text-ink-faint">Manual correction. Recorded in the ledger and the audit log under your name.</p>
      </div>

      <div role="group" aria-label="Direction" className="grid grid-cols-2 gap-1 rounded-pill bg-surface-strong p-1">
        {(
          [
            ["CREDIT", "Credit", Plus],
            ["DEBIT", "Debit", Minus],
          ] as const
        ).map(([value, label, Icon]) => (
          <button
            key={value}
            type="button"
            aria-pressed={direction === value}
            disabled={step === "confirm" || loading}
            onClick={() => setDirection(value)}
            className={clsx(
              "inline-flex items-center justify-center gap-1.5 rounded-pill py-2 text-[13px] font-semibold transition-colors",
              direction === value ? (value === "CREDIT" ? "bg-emerald text-white" : "bg-danger text-white") : "text-ink-muted"
            )}
          >
            <Icon size={14} />
            {label}
          </button>
        ))}
      </div>

      <TextField
        label="Amount (₦)"
        type="number"
        inputMode="decimal"
        min={0}
        step="0.01"
        value={amount}
        disabled={step === "confirm" || loading}
        onChange={(e) => setAmount(e.target.value)}
        placeholder="0.00"
        hint={`Up to ${formatNaira(MAX_NAIRA * 100)} per adjustment.`}
      />
      <TextField
        label="Reason"
        value={reason}
        disabled={step === "confirm" || loading}
        onChange={(e) => setReason(e.target.value)}
        placeholder="e.g. Duplicate charge corrected, ticket #123"
        maxLength={280}
      />

      {validAmount && (
        <div className="flex items-center justify-between rounded-tile bg-surface-strong/70 px-3.5 py-2.5 text-[13px]">
          <span className="text-ink-muted">Balance after</span>
          <span className="font-display font-semibold">
            {formatNaira(balanceKobo)} → <span className={after < 0 ? "text-danger" : ""}>{formatNaira(Math.max(after, 0))}</span>
          </span>
        </div>
      )}

      {error && <ErrorText>{error}</ErrorText>}
      {done && (
        <p role="status" className="rounded-tile bg-emerald-soft px-3 py-2 text-[13px] text-emerald">
          {done}
        </p>
      )}

      {step === "edit" ? (
        <Button variant="secondary" fullWidth onClick={review}>
          Review adjustment
        </Button>
      ) : (
        <div className="flex flex-col gap-3 rounded-tile border border-border-strong p-3">
          <p className="text-[13px]">
            You are about to <span className="font-semibold">{direction === "CREDIT" ? "credit" : "debit"} {formatNaira(amountKobo)}</span>. This posts to the ledger immediately and can only be undone by another adjustment.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button variant={direction === "CREDIT" ? "primary" : "danger"} fullWidth className="!py-2.5 !text-[14px]" onClick={submit} disabled={loading}>
              {loading ? "Applying…" : "Confirm"}
            </Button>
            <Button variant="secondary" fullWidth className="!py-2.5 !text-[14px]" onClick={() => setStep("edit")} disabled={loading}>
              Back
            </Button>
          </div>
        </div>
      )}
    </GlassCard>
  );
}
