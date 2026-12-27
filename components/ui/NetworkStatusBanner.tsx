"use client";

import { useEffect, useState } from "react";
import { AlertTriangle } from "lucide-react";
import type { Network, NetworkStatus } from "@/lib/network/status";

const LABEL: Record<Network, string> = { MTN: "MTN", AIRTEL: "Airtel", GLO: "Glo", "9MOBILE": "9mobile" };

/**
 * Shows a warning when a network's recent airtime or data purchases are failing more than usual.
 * Shows nothing when all networks are fine, or when the status can't be loaded.
 * `network` limits it to the network the customer has chosen.
 */
export function NetworkStatusBanner({ network }: { network?: Network | null }) {
  const [slow, setSlow] = useState<NetworkStatus[]>([]);

  useEffect(() => {
    let alive = true;
    fetch("/api/network-status")
      .then((r) => (r.ok ? r.json() : null))
      .then((body: { data: NetworkStatus[] } | null) => {
        if (alive && body) setSlow(body.data.filter((n) => n.status === "SLOW"));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const relevant = slow.filter((n) => !network || n.network === network);
  if (relevant.length === 0) return null;

  return (
    <div role="status" className="flex gap-3 rounded-tile border border-warn/30 bg-warn-soft p-4 text-warn">
      <AlertTriangle size={18} className="mt-0.5 shrink-0" />
      <div className="text-[13px] leading-relaxed">
        <p className="font-semibold">
          {relevant.map((n) => LABEL[n.network]).join(", ")} is slow right now
        </p>
        <p className="mt-0.5 text-ink-muted">
          Some purchases are failing. If one fails, your wallet is refunded automatically.
        </p>
      </div>
    </div>
  );
}
