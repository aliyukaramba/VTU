"use client";

import { useEffect, useState } from "react";
import { RotateCcw } from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import { safeFetch } from "@/lib/errors/client";
import { formatNaira } from "@/lib/wallet/money";

export type RenewalItem = {
  kind: "ELECTRICITY" | "CABLE";
  reference: string;
  lastPurchasedAt: string;
  lastAmountKobo: number;
  details: Record<string, unknown>;
};

/** The last few meters or smartcards the user paid for. Tapping one fills in the form above it. */
export function BuyAgain({ kind, onPick }: { kind: RenewalItem["kind"]; onPick: (item: RenewalItem) => void }) {
  const [items, setItems] = useState<RenewalItem[]>([]);

  useEffect(() => {
    safeFetch("/api/mobile/renewals")
      .then(async (r) => {
        if (!r.ok) return;
        const body = await r.json();
        setItems((body.data ?? []).filter((x: RenewalItem) => x.kind === kind).slice(0, 3));
      })
      .catch(() => setItems([]));
  }, [kind]);

  if (items.length === 0) return null;
  const name = kind === "ELECTRICITY" ? "Meter" : "Smartcard";

  return (
    <section className="flex flex-col gap-2">
      <h2 className="px-1 text-[13px] font-semibold uppercase tracking-wide text-ink-muted">Buy again</h2>
      <GlassCard className="flex flex-col gap-1 p-2">
        {items.map((item) => {
          const masked = item.reference.length > 4 ? `••••${item.reference.slice(-4)}` : item.reference;
          return (
            <button
              key={`${item.kind}-${item.reference}`}
              type="button"
              onClick={() => onPick(item)}
              aria-label={`Buy again for ${name.toLowerCase()} ${masked}, last paid ${formatNaira(item.lastAmountKobo)}`}
              className="tap-scale flex items-center gap-3 rounded-tile p-3 text-left"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
                <RotateCcw size={16} />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-[15px] font-semibold text-ink">
                  {name} {masked}
                </span>
                <span className="text-[13px] text-ink-muted">Last paid {formatNaira(item.lastAmountKobo)}</span>
              </span>
              <span className="text-[14px] font-bold text-accent">Use</span>
            </button>
          );
        })}
      </GlassCard>
    </section>
  );
}
