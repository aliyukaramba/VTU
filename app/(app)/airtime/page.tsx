"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { clsx } from "clsx";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { formatNaira } from "@/lib/wallet/money";
import { safeFetch, friendlyError } from "@/lib/errors/client";
import { ScPaymentField } from "@/components/referrals/ScPaymentField";

const NETWORKS = ["MTN", "GLO", "AIRTEL", "9MOBILE"] as const;
const QUICK_AMOUNTS = [100, 200, 500, 1000, 2000, 5000];

export default function AirtimePurchasePage() {
  const router = useRouter();
  const [network, setNetwork] = useState<(typeof NETWORKS)[number]>("MTN");
  const [amount, setAmount] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scAmount, setScAmount] = useState(0);

  const amountNaira = Number(amount);

  async function handlePurchase() {
    if (!Number.isInteger(amountNaira) || amountNaira < 50) return setError("Enter an amount of ₦50 or more");
    if (phone.replace(/\D/g, "").length < 10) return setError("Enter a valid phone number");

    setLoading(true);
    setError(null);

    try {
      const res = await safeFetch("/api/airtime/purchase", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ network, phoneNumber: phone, amountNaira, scAmount }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(friendlyError(res.status, data, "Couldn't complete this purchase"));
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
              network === n ? "border-accent bg-accent-soft text-accent" : "border-border-strong text-ink-muted"
            )}
          >
            {n}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-3">
        {QUICK_AMOUNTS.map((a) => (
          <button
            key={a}
            onClick={() => setAmount(String(a))}
            className={clsx(
              "tap-scale glass-card px-3 py-3 text-center text-[14px] font-semibold",
              amountNaira === a && "border-accent text-accent"
            )}
          >
            {formatNaira(a * 100)}
          </button>
        ))}
      </div>

      <GlassCard>
        <label className="text-[13px] text-ink-muted">Amount (₦)</label>
        <input
          type="number"
          inputMode="numeric"
          min={50}
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="500"
          className="mt-2 w-full bg-transparent text-[18px] text-ink outline-none placeholder:text-ink-faint"
        />
      </GlassCard>

      <GlassCard>
        <label className="text-[13px] text-ink-muted">Recipient phone number</label>
        <input
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="0801 234 5678"
          className="mt-2 w-full bg-transparent text-[18px] text-ink outline-none placeholder:text-ink-faint"
        />
      </GlassCard>

      {amountNaira >= 50 && <ScPaymentField priceKobo={amountNaira * 100} onChange={setScAmount} />}

      {error && <p className="text-[13px] text-danger">{error}</p>}

      <Button fullWidth onClick={handlePurchase} disabled={loading}>
        {loading
          ? "Processing…"
          : amountNaira >= 50
            ? scAmount >= amountNaira
              ? "Pay with SC"
              : `Pay ${formatNaira((amountNaira - scAmount) * 100)}`
            : "Continue"}
      </Button>
    </div>
  );
}
