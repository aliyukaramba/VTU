"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";

export function PricingForm({ serviceProductId, providerCostKobo }: { serviceProductId: string; providerCostKobo: number }) {
  const router = useRouter();
  const suggestedConsumer = Math.round((providerCostKobo / 100) * 1.15); // a sane 15% starting-point suggestion, not a locked value
  const [consumerPriceNaira, setConsumerPriceNaira] = useState(suggestedConsumer);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave() {
    setLoading(true);
    setError(null);

    const res = await fetch("/api/admin/pricing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        serviceProductId,
        consumerPriceNaira,
        businessPriceNaira: consumerPriceNaira * 0.97,
        resellerPriceNaira: consumerPriceNaira * 0.94,
        apiPriceNaira: consumerPriceNaira * 0.95,
      }),
    });
    const data = await res.json();

    if (!res.ok) {
      setError(data.error ?? "Couldn't update pricing");
      setLoading(false);
      return;
    }

    setLoading(false);
    router.refresh();
  }

  return (
    <div className="mt-3 flex items-center gap-2 border-t border-border pt-3">
      <input
        type="number"
        value={consumerPriceNaira}
        onChange={(e) => setConsumerPriceNaira(Number(e.target.value))}
        className="w-24 rounded-pill border border-border-strong bg-transparent px-3 py-1.5 text-[13px] outline-none"
      />
      <Button variant="secondary" onClick={handleSave} disabled={loading}>
        {loading ? "Saving…" : "Save"}
      </Button>
      {error && <span className="text-[12px] text-danger">{error}</span>}
    </div>
  );
}
