"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { clsx } from "clsx";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { formatNaira } from "@/lib/wallet/money";
import { safeFetch, friendlyError } from "@/lib/errors/client";
import { ScPaymentField } from "@/components/referrals/ScPaymentField";
import { NetworkLogo } from "@/components/network/network-logo";
import { NetworkStatusBanner } from "@/components/ui/NetworkStatusBanner";

const NETWORKS = ["MTN", "GLO", "AIRTEL", "9MOBILE"] as const;
const QUICK_AMOUNTS = [100, 200, 500, 1000, 2000, 5000];
const NETWORK_LABEL: Record<(typeof NETWORKS)[number], string> = { MTN: "MTN", GLO: "Glo", AIRTEL: "Airtel", "9MOBILE": "9mobile" };

export default function AirtimePurchasePage() {
  const router = useRouter();
  const [network, setNetwork] = useState<(typeof NETWORKS)[number]>("MTN");
  const [amount, setAmount] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scAmount, setScAmount] = useState(0);
  const [pin, setPin] = useState("");
  const [pinRequired, setPinRequired] = useState(false);
  // One key per distinct purchase: a retry after a dropped connection reuses it, so it can't buy twice.
  const attempt = useRef<{ sig: string; key: string } | null>(null);

  const amountNaira = Number(amount);

  async function handlePurchase() {
    if (!Number.isInteger(amountNaira) || amountNaira < 50) return setError("Enter an amount of ₦50 or more");
    if (phone.replace(/\D/g, "").length < 10) return setError("Enter a valid phone number");

    setLoading(true);
    setError(null);

    const sig = `${network}|${amountNaira}|${phone}|${scAmount}`;
    if (!attempt.current || attempt.current.sig !== sig) attempt.current = { sig, key: crypto.randomUUID() };

    try {
      const res = await safeFetch("/api/airtime/purchase", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": attempt.current.key },
        body: JSON.stringify({ network, phoneNumber: phone, amountNaira, scAmount, transactionPin: pinRequired ? pin : undefined }),
      });
      const data = await res.json();
      attempt.current = null;

      if (!res.ok) {
        if (data?.requiresPin) setPinRequired(true);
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
      <NetworkStatusBanner network={network} />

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
                  "flex h-14 w-14 items-center justify-center overflow-hidden rounded-full border-[3px] transition",
                  active ? "border-[#16bac6] shadow-[0_0_0_3px_rgba(22,186,198,0.25)]" : "border-transparent"
                )}
              >
                <NetworkLogo network={n} />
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

      {pinRequired && (
        <GlassCard>
          <label className="text-[13px] text-ink-muted">Transaction PIN</label>
          <input
            type="password"
            inputMode="numeric"
            maxLength={6}
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder="••••"
            className="mt-2 w-full bg-transparent text-[18px] text-ink outline-none placeholder:text-ink-faint"
          />
        </GlassCard>
      )}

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
