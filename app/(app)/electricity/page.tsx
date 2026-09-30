"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { clsx } from "clsx";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";

const DISCOS = ["IKEDC", "EKEDC", "AEDC", "PHEDC", "KEDCO", "IBEDC", "JEDC", "KAEDCO"] as const;

export default function ElectricityPurchasePage() {
  const router = useRouter();
  const [discoCode, setDiscoCode] = useState<(typeof DISCOS)[number]>("IKEDC");
  const [meterType, setMeterType] = useState<"PREPAID" | "POSTPAID">("PREPAID");
  const [meterNumber, setMeterNumber] = useState("");
  const [amount, setAmount] = useState<number | "">("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [verifiedName, setVerifiedName] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [verifyUnsupported, setVerifyUnsupported] = useState(false);

  // Any change to what identifies the account invalidates a prior verification.
  useEffect(() => {
    setVerifiedName(null);
    setVerifyError(null);
    setVerifyUnsupported(false);
  }, [discoCode, meterNumber, meterType]);

  async function handleVerify() {
    if (!meterNumber) return;
    setVerifying(true);
    setVerifyError(null);
    const res = await fetch("/api/electricity/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ discoCode, meterNumber, meterType }),
    });
    const data = await res.json();
    setVerifying(false);
    if (!res.ok) {
      if (data.unsupported) setVerifyUnsupported(true);
      else setVerifyError(data.error ?? "Couldn't verify this meter");
      return;
    }
    setVerifiedName(data.customerName);
  }

  async function handlePurchase() {
    if (!meterNumber) return setError("Enter your meter number");
    if (!verifiedName && !verifyUnsupported) return setError("Verify the meter number first");
    if (!amount || amount <= 0) return setError("Enter an amount");

    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/electricity/purchase", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ discoCode, meterNumber, meterType, amountNaira: amount, verifiedCustomerName: verifiedName ?? undefined }),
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
      <PageHeader title="Buy electricity" backHref="/dashboard" />

      <GlassCard>
        <label className="text-[13px] text-ink-muted">Distribution company</label>
        <select
          value={discoCode}
          onChange={(e) => setDiscoCode(e.target.value as (typeof DISCOS)[number])}
          className="mt-2 w-full appearance-none bg-transparent text-[16px] text-ink outline-none"
        >
          {DISCOS.map((d) => (
            <option key={d} value={d} className="bg-bg-elevated">
              {d}
            </option>
          ))}
        </select>
      </GlassCard>

      <div className="flex gap-2">
        {(["PREPAID", "POSTPAID"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setMeterType(t)}
            className={clsx(
              "tap-scale flex-1 rounded-pill border px-4 py-2.5 text-[13px] font-medium",
              meterType === t ? "border-gold bg-gold-soft text-gold" : "border-border-strong text-ink-muted"
            )}
          >
            {t === "PREPAID" ? "Prepaid" : "Postpaid"}
          </button>
        ))}
      </div>

      <GlassCard>
        <label className="text-[13px] text-ink-muted">Meter number</label>
        <div className="mt-2 flex items-center gap-2">
          <input
            value={meterNumber}
            onChange={(e) => setMeterNumber(e.target.value)}
            placeholder="e.g. 04012345678"
            inputMode="numeric"
            className="w-full bg-transparent text-[18px] text-ink outline-none placeholder:text-ink-faint"
          />
          {!verifiedName && !verifyUnsupported && (
            <button
              onClick={handleVerify}
              disabled={verifying || meterNumber.length < 6}
              className="tap-scale shrink-0 rounded-pill border border-border-strong px-3 py-1.5 text-[12px] text-ink-muted disabled:opacity-40"
            >
              {verifying ? "Checking…" : "Verify"}
            </button>
          )}
        </div>
        {verifiedName && <p className="mt-2 text-[13px] text-emerald">✓ {verifiedName}</p>}
        {verifyError && <p className="mt-2 text-[13px] text-danger">{verifyError}</p>}
        {verifyUnsupported && (
          <p className="mt-2 text-[12px] text-ink-faint">
            Name verification isn&apos;t available for this disco — double-check the meter number carefully.
          </p>
        )}
      </GlassCard>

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
      </GlassCard>

      {error && <p className="text-[13px] text-danger">{error}</p>}

      <Button fullWidth onClick={handlePurchase} disabled={loading || (!verifiedName && !verifyUnsupported)}>
        {loading ? "Processing…" : "Buy electricity"}
      </Button>
    </div>
  );
}
