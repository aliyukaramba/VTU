"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { ErrorText } from "./ui";
import { safeFetch, friendlyError } from "@/lib/errors/client";

export function PricingForm({ serviceProductId, providerCostKobo }: { serviceProductId: string; providerCostKobo: number }) {
  const router = useRouter();
  const suggestedConsumer = Math.round((providerCostKobo / 100) * 1.15); // a sane 15% starting-point suggestion, not a locked value
  const [consumerPriceNaira, setConsumerPriceNaira] = useState(suggestedConsumer);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave() {
    setLoading(true);
    setError(null);

    const res = await safeFetch("/api/admin/pricing", {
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
      setError(friendlyError(res.status, data, "Couldn't update pricing"));
      setLoading(false);
      return;
    }

    setLoading(false);
    router.refresh();
  }

  return (
    <div className="mt-3 flex flex-col gap-2 border-t border-border pt-3">
      <div className="flex items-center gap-2">
        <label className="flex flex-1 items-center gap-2 rounded-tile border border-border-strong bg-surface-strong/60 px-3.5 py-2 focus-within:border-[#16bac6] focus-within:ring-2 focus-within:ring-[#16bac6]/30">
          <span className="text-[13px] text-ink-faint">₦</span>
          <input
            type="number"
            inputMode="decimal"
            aria-label="Selling price in naira"
            value={consumerPriceNaira}
            onChange={(e) => setConsumerPriceNaira(Number(e.target.value))}
            className="w-full bg-transparent text-[14px] font-semibold outline-none"
          />
        </label>
        <Button variant="primary" className="!px-5 !py-2.5 !text-[14px]" onClick={handleSave} disabled={loading}>
          {loading ? "Saving…" : "Save price"}
        </Button>
      </div>
      {error && <ErrorText>{error}</ErrorText>}
    </div>
  );
}
