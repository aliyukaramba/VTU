"use client";

import { useEffect, useState } from "react";
import { GlassCard } from "@/components/ui/GlassCard";
import { formatNaira } from "@/lib/wallet/money";
import { safeFetch } from "@/lib/errors/client";

interface Props {
  giveawayId: string;
  initialStatus: string;
  recipientCount: number;
  totalAmountKobo: number;
}

interface BatchResult {
  giveawayStatus: string;
  remainingPending: number;
  succeeded: number;
  failed: number;
}

const TERMINAL_STATUSES = new Set(["COMPLETED", "PARTIALLY_COMPLETED", "FAILED"]);

export function GiveawayProgress({ giveawayId, initialStatus, recipientCount, totalAmountKobo }: Props) {
  const [status, setStatus] = useState(initialStatus);
  const [processedSoFar, setProcessedSoFar] = useState(0);

  useEffect(() => {
    if (TERMINAL_STATUSES.has(status)) return;

    let cancelled = false;

    async function tick() {
      try {
        const res = await safeFetch(`/api/giveaways/${giveawayId}/process`, { method: "POST" });
        const data: BatchResult = await res.json();
        if (cancelled) return;

        setProcessedSoFar((n) => n + data.succeeded + data.failed);
        setStatus(data.giveawayStatus);

        if (!TERMINAL_STATUSES.has(data.giveawayStatus)) {
          setTimeout(tick, 1500);
        }
      } catch {
        if (!cancelled) setTimeout(tick, 3000);
      }
    }

    tick();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [giveawayId]);

  if (status === "COMPLETED" || status === "PARTIALLY_COMPLETED" || status === "FAILED") {
    return (
      <GlassCard className="text-center">
        <p className="font-display text-[20px] font-semibold">
          {status === "COMPLETED" ? "Giveaway completed 🎉" : status === "FAILED" ? "Giveaway failed" : "Giveaway completed"}
        </p>
        <p className="mt-1 text-[13px] text-ink-muted">
          {recipientCount} recipients · {formatNaira(totalAmountKobo)} total
        </p>
      </GlassCard>
    );
  }

  return (
    <GlassCard className="text-center">
      <div className="mx-auto mb-3 h-10 w-10 animate-spin rounded-full border-2 border-accent border-t-transparent" />
      <p className="font-display text-[16px] font-semibold">Sending to your recipients…</p>
      <p className="mt-1 text-[13px] text-ink-muted">
        {processedSoFar} of {recipientCount} processed
      </p>
    </GlassCard>
  );
}
