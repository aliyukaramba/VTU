"use client";

import { useEffect, useState } from "react";
import { clsx } from "clsx";
import { GlassCard } from "@/components/ui/GlassCard";
import { safeFetch } from "@/lib/errors/client";
import { formatNaira } from "@/lib/wallet/money";

/**
 * Lets the buyer pay part of a purchase with SC (1 SC = ₦1). Calls
 * `onChange` with the whole-SC amount to send with the request, which is
 * 0 when SC isn't used. Renders nothing if the user has no SC.
 */
export function ScPaymentField({ priceKobo, onChange }: { priceKobo: number; onChange: (scAmount: number) => void }) {
  const [balance, setBalance] = useState<number | null>(null);
  const [frozen, setFrozen] = useState(false);
  const [useSc, setUseSc] = useState(false);
  const [scInput, setScInput] = useState("");

  useEffect(() => {
    safeFetch("/api/referrals/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) {
          setBalance(d.sc.balanceSc);
          setFrozen(d.sc.isFrozen);
        }
      })
      .catch(() => {});
  }, []);

  const priceNaira = Math.floor(Math.max(0, priceKobo) / 100);
  const maxSc = balance == null ? 0 : Math.min(balance, priceNaira);
  const requested = useSc ? Math.min(Math.max(0, Math.floor(Number(scInput) || 0)), maxSc) : 0;

  useEffect(() => {
    onChange(requested);
    // onChange is a state setter from the parent; only the value matters here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requested]);

  if (balance == null) return null;
  const hasSc = balance > 0;

  if (frozen) {
    return <p className="text-[13px] text-ink-muted">SC payments are paused on your account. Contact support if you think this is a mistake.</p>;
  }

  const remainingKobo = Math.max(0, priceKobo - requested * 100);

  return (
    <GlassCard className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[14px] font-medium">Pay part with SC</p>
          <p className="text-[12px] text-ink-faint">
            {hasSc ? `You have ${balance} SC (1 SC = ₦1)` : "You have 0 SC. Refer friends to earn SC."}
          </p>
        </div>
        <button
          type="button"
          disabled={!hasSc}
          onClick={() => {
            setUseSc((v) => !v);
            setScInput(String(maxSc));
          }}
          className={clsx(
            "tap-scale rounded-pill border px-4 py-2 text-[13px] font-medium disabled:cursor-not-allowed disabled:opacity-50",
            useSc ? "border-accent bg-accent-soft text-accent" : "border-border-strong text-ink-muted"
          )}
        >
          {useSc ? "On" : "Use SC"}
        </button>
      </div>

      {useSc && (
        <div className="flex flex-col gap-2 border-t border-border pt-3">
          <label className="text-[13px] text-ink-muted">SC to use (max {maxSc})</label>
          <input
            type="number"
            inputMode="numeric"
            min={0}
            max={maxSc}
            value={scInput}
            onChange={(e) => setScInput(e.target.value)}
            className="w-full bg-transparent text-[18px] text-ink outline-none"
          />
          <p className="text-[12px] text-ink-faint">
            {requested > 0 ? `Charged to your wallet: ${formatNaira(remainingKobo)}` : "No SC will be used."}
          </p>
        </div>
      )}
    </GlassCard>
  );
}
