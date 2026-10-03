"use client";

import { useState } from "react";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { safeFetch, friendlyError } from "@/lib/errors/client";

const PRESETS = [1000, 2000, 5000, 10000];

export default function FundWalletPage() {
  const [amount, setAmount] = useState<number | "">("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFund() {
    if (!amount || amount <= 0) {
      setError("Enter an amount to fund");
      return;
    }
    setLoading(true);
    setError(null);

    try {
      const res = await safeFetch("/api/wallet/fund", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amountNaira: amount }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(friendlyError(res.status, data, "Couldn't start funding right now"));
        setLoading(false);
        return;
      }

      window.location.href = data.authorizationUrl;
    } catch {
      setError("Something went wrong. Check your connection and try again.");
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Fund wallet" backHref="/wallet" />

      <GlassCard>
        <label className="text-[13px] text-ink-muted">Amount (₦)</label>
        <input
          type="number"
          inputMode="numeric"
          value={amount}
          onChange={(e) => setAmount(e.target.value ? Number(e.target.value) : "")}
          placeholder="0"
          className="font-display mt-2 w-full bg-transparent text-[32px] font-semibold text-ink outline-none placeholder:text-ink-faint"
        />

        <div className="mt-4 flex flex-wrap gap-2">
          {PRESETS.map((preset) => (
            <button
              key={preset}
              onClick={() => setAmount(preset)}
              className="tap-scale rounded-pill border border-border-strong px-3.5 py-1.5 text-[13px] text-ink-muted hover:text-ink"
            >
              ₦{preset.toLocaleString()}
            </button>
          ))}
        </div>
      </GlassCard>

      {error && <p className="text-[13px] text-danger">{error}</p>}

      <Button fullWidth onClick={handleFund} disabled={loading}>
        {loading ? "Redirecting to Paystack…" : "Continue to payment"}
      </Button>
    </div>
  );
}
