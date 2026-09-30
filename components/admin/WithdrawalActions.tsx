"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";

export function WithdrawalActions({ withdrawalId }: { withdrawalId: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<"idle" | "pay" | "reject">("idle");
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit() {
    if (value.trim().length < 3) {
      setError(mode === "pay" ? "Enter the transfer reference" : "Enter a reason (at least 3 characters)");
      return;
    }
    setLoading(true);
    setError(null);
    const res = await fetch(`/api/admin/withdrawals/${withdrawalId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        mode === "pay" ? { action: "PAY", payoutReference: value } : { action: "REJECT", reason: value }
      ),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(data.error ?? "Couldn't process this withdrawal");
      return;
    }
    router.refresh();
  }

  if (mode === "idle") {
    return (
      <div className="mt-3 flex gap-2 border-t border-border pt-3">
        <Button variant="secondary" onClick={() => setMode("pay")}>
          Mark paid
        </Button>
        <Button variant="danger" onClick={() => setMode("reject")}>
          Reject &amp; refund
        </Button>
      </div>
    );
  }

  return (
    <div className="mt-3 flex flex-col gap-2 border-t border-border pt-3">
      <input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={mode === "pay" ? "Bank transfer reference" : "Reason for rejecting"}
        className="bg-transparent text-[13px] text-ink outline-none placeholder:text-ink-faint"
      />
      {error && <p className="text-[12px] text-danger">{error}</p>}
      <div className="flex gap-2">
        <Button variant={mode === "pay" ? "primary" : "danger"} onClick={submit} disabled={loading}>
          {loading ? "Processing…" : "Confirm"}
        </Button>
        <Button variant="ghost" onClick={() => setMode("idle")}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
