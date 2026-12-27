"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import type { Network, NetworkStatus } from "@/lib/network/status";

const LABEL: Record<Network, string> = { MTN: "MTN", AIRTEL: "Airtel", GLO: "Glo", "9MOBILE": "9mobile" };

/**
 * Shows a small "network OK" line for the chosen network when it is healthy,
 * and a warning with the success rate when its recent purchases are failing.
 * Shows nothing when the status can't be loaded or no network is chosen.
 */
export function NetworkStatusBanner({ network }: { network?: Network | null }) {
  const [statuses, setStatuses] = useState<NetworkStatus[]>([]);

  useEffect(() => {
    let alive = true;
    fetch("/api/network-status")
      .then((r) => (r.ok ? r.json() : null))
      .then((body: { data: NetworkStatus[] } | null) => {
        if (alive && body) setStatuses(body.data);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  if (!network) return null;
  const current = statuses.find((n) => n.network === network);
  if (!current) return null;

  if (current.status === "OK") {
    return (
      <p className="mb-4 flex items-center gap-2 text-[12px] text-ink-muted">
        <CheckCircle2 size={14} className="shrink-0 text-emerald" />
        {LABEL[network]} network is working normally
      </p>
    );
  }

  return (
    <div role="status" className="mb-4 flex gap-3 rounded-tile border border-warn/30 bg-warn-soft p-4 text-warn">
      <AlertTriangle size={18} className="mt-0.5 shrink-0" />
      <div className="text-[13px] leading-relaxed">
        <p className="font-semibold">
          {LABEL[network]} is slow right now
          {current.successPct !== null ? ` (${current.successPct}% of recent purchases succeeded)` : ""}
        </p>
        <p className="mt-0.5 text-ink-muted">
          Some purchases are failing. If one fails, your wallet is refunded automatically.
        </p>
      </div>
    </div>
  );
}
