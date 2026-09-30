"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { clsx } from "clsx";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";

const NETWORKS = ["MTN", "GLO", "AIRTEL", "9MOBILE"] as const;
const PRESETS = [100, 200, 500, 1000, 2000];

export default function AirtimePurchasePage() {
  const router = useRouter();
  const [network, setNetwork] = useState<(typeof NETWORKS)[number]>("MTN");
  const [amount, setAmount] = useState<number | "">("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handlePurchase() {
    if (!amount || amount <= 0) return setError("Enter an amount");
    if (phone.length < 10) return setError("Enter a valid phone number");

    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/airtime/purchase", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ network, phoneNumber: phone, amountNaira: amount }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Couldn't complete this purchase");
        setLoading(false);
        return;
      }
      router.push(`/activity/${data.transactionId}`);
    } catch {
      setError("Something went wrong. Check your connection and try again.");
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Buy airtime" backHref="/dashboard" />

      <div className="flex gap-2 overflow-x-auto no-scrollbar">
        {NETWORKS.map((n) => (
          <button
            key={n}
            onClick={() => setNetwork(n)}
            className={clsx(
              "tap-scale shrink-0 rounded-pill border px-4 py-2 text-[13px] font-medium",
              network === n ? "border-gold bg-gold-soft text-gold" : "border-border-strong text-ink-muted"
            )}
          >
            {n}
          </button>
        ))}
      </div>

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

      <GlassCard>
        <label className="text-[13px] text-ink-muted">Phone number</label>
        <input
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="0801 234 5678"
          className="mt-2 w-full bg-transparent text-[18px] text-ink outline-none placeholder:text-ink-faint"
        />
      </GlassCard>

      {error && <p className="text-[13px] text-danger">{error}</p>}

      <Button fullWidth onClick={handlePurchase} disabled={loading}>
        {loading ? "Processing…" : "Buy airtime"}
      </Button>
    </div>
  );
}
