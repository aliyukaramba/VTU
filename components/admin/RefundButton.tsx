"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { GlassCard } from "@/components/ui/GlassCard";
import { ErrorText, TextField } from "./ui";
import { safeFetch, friendlyError } from "@/lib/errors/client";

export function RefundButton({ transactionId }: { transactionId: string }) {
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleRefund() {
    if (reason.trim().length < 5) return setError("Enter a reason (at least 5 characters)");
    setLoading(true);
    setError(null);

    const res = await safeFetch("/api/admin/refunds", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ transactionId, reason }),
    });
    const data = await res.json();

    if (!res.ok) {
      setError(friendlyError(res.status, data, "Couldn't process this refund"));
      setLoading(false);
      return;
    }

    router.refresh();
  }

  return (
    <GlassCard className="flex flex-col gap-3 border-danger/25">
      <div>
        <p className="text-[14px] font-semibold">Issue a manual refund</p>
        <p className="text-[12px] text-ink-faint">Returns the amount to the customer&apos;s wallet.</p>
      </div>
      <TextField
        aria-label="Refund reason"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder="Reason (shown in the audit log)"
      />
      {error && <ErrorText>{error}</ErrorText>}
      <Button variant="danger" fullWidth onClick={handleRefund} disabled={loading}>
        {loading ? "Processing…" : "Refund this transaction"}
      </Button>
    </GlassCard>
  );
}
