"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { clsx } from "clsx";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { formatNaira } from "@/lib/wallet/money";
import { safeFetch, friendlyError } from "@/lib/errors/client";
import { DISCOS } from "@/lib/providers/vtpass/discos";
import { BuyAgain, type RenewalItem } from "@/components/ui/BuyAgain";

const METER_TYPES = ["PREPAID", "POSTPAID"] as const;

interface VerifiedMeter {
  customerName: string;
  address: string | null;
  minPurchaseNaira: number | null;
}

export default function ElectricityPurchasePage() {
  const router = useRouter();
  const [disco, setDisco] = useState("");
  const [meterType, setMeterType] = useState<(typeof METER_TYPES)[number]>("PREPAID");
  const [meterNumber, setMeterNumber] = useState("");
  const [verified, setVerified] = useState<VerifiedMeter | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [amount, setAmount] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pin, setPin] = useState("");
  const [pinRequired, setPinRequired] = useState(false);
  // One key per distinct purchase: a retry after a dropped connection reuses it, so it can't buy twice.
  const attempt = useRef<{ sig: string; key: string } | null>(null);

  const amountNaira = Number(amount);

  // Any change to what was verified invalidates the verification.
  function resetVerification() {
    setVerified(null);
    setError(null);
  }

  async function handleVerify() {
    if (!disco) return setError("Choose your electricity company");
    if (!/^\d{6,13}$/.test(meterNumber)) return setError("Enter a valid meter number");

    setVerifying(true);
    setError(null);
    try {
      const res = await safeFetch("/api/electricity/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ discoCode: disco, meterNumber, meterType }),
      });
      const data = await res.json();
      if (!res.ok) {
        setVerified(null);
        setError(friendlyError(res.status, data, "Couldn't verify this meter"));
      } else {
        setVerified(data as VerifiedMeter);
      }
    } catch {
      setError("Something went wrong. Check your connection and try again.");
    }
    setVerifying(false);
  }

  async function handlePurchase() {
    if (!verified) return setError("Verify the meter first");
    if (!Number.isInteger(amountNaira) || amountNaira < (verified.minPurchaseNaira ?? 500)) {
      return setError(`Enter an amount of ${formatNaira((verified.minPurchaseNaira ?? 500) * 100)} or more`);
    }
    if (phone.replace(/\D/g, "").length < 10) return setError("Enter a valid phone number");

    setLoading(true);
    setError(null);

    const sig = `${disco}|${meterNumber}|${meterType}|${amountNaira}|${phone}`;
    if (!attempt.current || attempt.current.sig !== sig) attempt.current = { sig, key: crypto.randomUUID() };

    try {
      const res = await safeFetch("/api/electricity/purchase", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": attempt.current.key },
        body: JSON.stringify({
          discoCode: disco,
          meterNumber,
          meterType,
          amountNaira,
          phoneNumber: phone,
          transactionPin: pinRequired ? pin : undefined,
        }),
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
      <PageHeader title="Pay electricity" backHref="/dashboard" />
      <BuyAgain
        kind="ELECTRICITY"
        onPick={(item: RenewalItem) => {
          const d = item.details as { discoCode?: string; meterType?: (typeof METER_TYPES)[number]; meterNumber?: string };
          if (!d.discoCode || !d.meterType || !d.meterNumber) return;
          setDisco(d.discoCode);
          setMeterType(d.meterType);
          setMeterNumber(d.meterNumber);
          setAmount(String(item.lastAmountKobo / 100));
          setVerified(null);
        }}
      />

      <GlassCard>
        <label className="text-[13px] text-ink-muted">Electricity company</label>
        <select
          value={disco}
          onChange={(e) => {
            setDisco(e.target.value);
            resetVerification();
          }}
          className="mt-2 w-full bg-transparent text-[16px] text-ink outline-none"
        >
          <option value="">Select…</option>
          {Object.entries(DISCOS).map(([code, d]) => (
            <option key={code} value={code}>
              {d.label}
            </option>
          ))}
        </select>
      </GlassCard>

      <div className="flex gap-2">
        {METER_TYPES.map((t) => (
          <button
            key={t}
            onClick={() => {
              setMeterType(t);
              resetVerification();
            }}
            className={clsx(
              "tap-scale rounded-pill px-4 py-2 text-[13px] font-semibold transition",
              meterType === t ? "bg-accent text-white shadow-card" : "glass-card text-ink-muted"
            )}
          >
            {t === "PREPAID" ? "Prepaid" : "Postpaid"}
          </button>
        ))}
      </div>

      <GlassCard>
        <label className="text-[13px] text-ink-muted">Meter number</label>
        <input
          type="text"
          inputMode="numeric"
          value={meterNumber}
          onChange={(e) => {
            setMeterNumber(e.target.value.replace(/\D/g, ""));
            resetVerification();
          }}
          placeholder="Meter / account number"
          className="mt-2 w-full bg-transparent text-[18px] text-ink outline-none placeholder:text-ink-faint"
        />
      </GlassCard>

      {!verified && (
        <Button fullWidth onClick={handleVerify} disabled={verifying}>
          {verifying ? "Checking…" : "Verify meter"}
        </Button>
      )}

      {verified && (
        <>
          <GlassCard>
            <p className="text-[13px] text-ink-muted">Meter belongs to</p>
            <p className="mt-1 text-[16px] font-semibold">{verified.customerName}</p>
            {verified.address && <p className="mt-0.5 text-[13px] text-ink-muted">{verified.address}</p>}
            <p className="mt-2 text-[12px] text-ink-faint">Not your meter? Change the number above and verify again.</p>
          </GlassCard>

          <GlassCard>
            <label className="text-[13px] text-ink-muted">Amount (₦)</label>
            <input
              type="number"
              inputMode="numeric"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder={String(verified.minPurchaseNaira ?? 1000)}
              className="mt-2 w-full bg-transparent text-[18px] text-ink outline-none placeholder:text-ink-faint"
            />
          </GlassCard>

          <GlassCard>
            <label className="text-[13px] text-ink-muted">Your phone number</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="0801 234 5678"
              className="mt-2 w-full bg-transparent text-[18px] text-ink outline-none placeholder:text-ink-faint"
            />
          </GlassCard>
        </>
      )}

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

      {verified && (
        <Button fullWidth onClick={handlePurchase} disabled={loading}>
          {loading ? "Processing…" : amountNaira > 0 ? `Pay ${formatNaira(amountNaira * 100)}` : "Continue"}
        </Button>
      )}
    </div>
  );
}
