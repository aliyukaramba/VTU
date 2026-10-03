"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { safeFetch, friendlyError } from "@/lib/errors/client";

export default function WithdrawPage() {
  const router = useRouter();
  const [amount, setAmount] = useState<number | "">("");
  const [bankCode, setBankCode] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [pin, setPin] = useState("");
  const [needsPin, setNeedsPin] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit() {
    if (!amount || accountNumber.length !== 10 || !bankCode) {
      setError("Fill in a valid amount, bank code and 10-digit account number");
      return;
    }
    setLoading(true);
    setError(null);

    const res = await safeFetch("/api/wallet/withdraw", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amountNaira: amount, bankCode, accountNumber, pin: pin || undefined }),
    });
    const data = await res.json();
    setLoading(false);

    if (!res.ok) {
      if (data.code === "PIN_REQUIRED" || data.code === "PIN_NOT_SET") setNeedsPin(true);
      setError(friendlyError(res.status, data, "Couldn't submit this withdrawal"));
      return;
    }
    router.push("/wallet");
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Withdraw" backHref="/wallet" />

      <GlassCard>
        <label className="text-[13px] text-ink-muted">Amount (₦)</label>
        <input
          type="number"
          inputMode="numeric"
          value={amount}
          onChange={(e) => setAmount(e.target.value ? Number(e.target.value) : "")}
          className="font-display mt-2 w-full bg-transparent text-[28px] font-semibold text-ink outline-none"
          placeholder="0"
        />
      </GlassCard>

      <GlassCard className="flex flex-col gap-3">
        <input
          value={bankCode}
          onChange={(e) => setBankCode(e.target.value)}
          placeholder="Bank code"
          className="bg-transparent text-[15px] text-ink outline-none placeholder:text-ink-faint"
        />
        <input
          value={accountNumber}
          onChange={(e) => setAccountNumber(e.target.value)}
          placeholder="10-digit account number"
          inputMode="numeric"
          maxLength={10}
          className="border-t border-border bg-transparent pt-3 text-[15px] text-ink outline-none placeholder:text-ink-faint"
        />
      </GlassCard>

      {needsPin && (
        <GlassCard>
          <label className="text-[13px] text-ink-muted">Transaction PIN</label>
          <input
            type="password"
            inputMode="numeric"
            maxLength={6}
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            className="font-display mt-2 w-full bg-transparent text-[24px] tracking-[0.3em] text-ink outline-none"
            placeholder="••••"
          />
        </GlassCard>
      )}

      {error && <p className="text-[13px] text-danger">{error}</p>}

      <Button fullWidth onClick={handleSubmit} disabled={loading}>
        {loading ? "Submitting…" : "Request withdrawal"}
      </Button>
    </div>
  );
}
