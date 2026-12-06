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
const NETWORK_LABEL: Record<(typeof NETWORKS)[number], string> = { MTN: "MTN", GLO: "Glo", AIRTEL: "Airtel", "9MOBILE": "9mobile" };
/** Approximate brand colours for the network badges. */
const NETWORK_BRAND: Record<(typeof NETWORKS)[number], { bg: string; fg: string }> = {
  MTN: { bg: "#FFCC00", fg: "#000000" },
  GLO: { bg: "#00A651", fg: "#FFFFFF" },
  AIRTEL: { bg: "#E40000", fg: "#FFFFFF" },
  "9MOBILE": { bg: "#006B3F", fg: "#FFFFFF" },
};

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

      <div className="grid grid-cols-4 gap-2">
        {NETWORKS.map((n) => {
          const active = network === n;
          return (
            <button
              key={n}
              type="button"
              onClick={() => setNetwork(n)}
              aria-pressed={active}
              className="tap-scale flex flex-col items-center gap-2"
            >
              <span
                className={clsx(
                  "flex h-14 w-14 items-center justify-center rounded-full border-[3px] text-[13px] font-bold transition",
                  active ? "border-[#16bac6] shadow-[0_0_0_3px_rgba(22,186,198,0.25)]" : "border-transparent"
                )}
                style={{ background: NETWORK_BRAND[n].bg, color: NETWORK_BRAND[n].fg }}
              >
                {n === "MTN" ? "MTN" : NETWORK_LABEL[n].charAt(0)}
              </span>
              <span className={clsx("text-[12px] font-semibold", active ? "text-accent" : "text-ink-muted")}>{NETWORK_LABEL[n]}</span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-3 gap-3">
        {QUICK_AMOUNTS.map((a) => (
          <button
            key={a}
            onClick={() => setAmount(String(a))}
            className={clsx(
              "tap-scale rounded-tile px-3 py-3 text-center text-[14px] font-semibold",
              amountNaira === a ? "bg-accent text-white shadow-card" : "glass-card"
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
