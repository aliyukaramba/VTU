"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { clsx } from "clsx";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { formatNaira } from "@/lib/wallet/money";
import { safeFetch, friendlyError } from "@/lib/errors/client";
import { ScPaymentField } from "@/components/referrals/ScPaymentField";

const NETWORKS = ["MTN", "GLO", "AIRTEL", "9MOBILE"] as const;

interface Plan {
  id: string;
  name: string;
  capacity: string;
  validity: string;
  priceKobo: number;
}

export default function DataPurchasePage() {
  const router = useRouter();
  const [network, setNetwork] = useState<(typeof NETWORKS)[number]>("MTN");
  const [plans, setPlans] = useState<Plan[]>([]);
  const [selectedPlan, setSelectedPlan] = useState<Plan | null>(null);
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scAmount, setScAmount] = useState(0);

  useEffect(() => {
    setSelectedPlan(null);
    safeFetch(`/api/data/plans?network=${network}`)
      .then((r) => r.json())
      .then((d) => setPlans(d.data ?? []))
      .catch(() => setPlans([]));
  }, [network]);

  async function handlePurchase() {
    if (!selectedPlan) return setError("Choose a data plan");
    if (phone.length < 10) return setError("Enter a valid phone number");

    setLoading(true);
    setError(null);

    try {
      const res = await safeFetch("/api/data/purchase", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ serviceProductId: selectedPlan.id, phoneNumber: phone, scAmount }),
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
      <PageHeader title="Buy data" backHref="/dashboard" />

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

      <div className="grid grid-cols-2 gap-3">
        {plans.map((plan) => (
          <button
            key={plan.id}
            onClick={() => setSelectedPlan(plan)}
            className={clsx(
              "tap-scale glass-card flex flex-col items-start gap-1 px-4 py-3.5 text-left",
              selectedPlan?.id === plan.id && "border-accent"
            )}
          >
            <span className="font-display text-[16px] font-semibold">{plan.capacity}</span>
            <span className="text-[12px] text-ink-faint">{plan.validity}</span>
            <span className="mt-1 text-[14px] font-medium text-accent">{formatNaira(plan.priceKobo)}</span>
          </button>
        ))}
        {plans.length === 0 && (
          <p className="col-span-2 py-6 text-center text-[13px] text-ink-muted">No plans available for {network} right now.</p>
        )}
      </div>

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

      {selectedPlan && <ScPaymentField priceKobo={selectedPlan.priceKobo} onChange={setScAmount} />}

      {error && <p className="text-[13px] text-danger">{error}</p>}

      <Button fullWidth onClick={handlePurchase} disabled={loading}>
        {loading
          ? "Processing…"
          : selectedPlan
            ? scAmount * 100 >= selectedPlan.priceKobo
              ? "Pay with SC"
              : `Pay ${formatNaira(selectedPlan.priceKobo - scAmount * 100)}`
            : "Continue"}
      </Button>
    </div>
  );
}
