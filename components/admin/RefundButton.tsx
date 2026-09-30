"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { GlassCard } from "@/components/ui/GlassCard";

export function RefundButton({ transactionId }: { transactionId: string }) {
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleRefund() {
    if (reason.trim().length < 5) return setError("Enter a reason (at least 5 characters)");
    setLoading(true);
    setError(null);

    const res = await fetch("/api/admin/refunds", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ transactionId, reason }),
    });
    const data = await res.json();

    if (!res.ok) {
      setError(data.error ?? "Couldn't process this refund");
      setLoading(false);
      return;
    }

    router.refresh();
  }

  return (
    <GlassCard className="flex flex-col gap-3 border-accent/30">
      <label className="text-[13px] text-ink-muted">Issue a manual refund</label>
      <input
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder="Reason (shown in the audit log)"
        className="bg-transparent text-[14px] text-ink outline-none placeholder:text-ink-faint"
      />
      {error && <p className="text-[13px] text-danger">{error}</p>}
      <Button variant="danger" onClick={handleRefund} disabled={loading}>
        {loading ? "Processing…" : "Refund this transaction"}
      </Button>
    </GlassCard>
  );
}
