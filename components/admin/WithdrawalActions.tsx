"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ErrorText, TextField } from "./ui";
import { safeFetch, friendlyError } from "@/lib/errors/client";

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
    const res = await safeFetch(`/api/admin/withdrawals/${withdrawalId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        mode === "pay" ? { action: "PAY", payoutReference: value } : { action: "REJECT", reason: value }
      ),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(friendlyError(res.status, data, "Couldn't process this withdrawal"));
      return;
    }
    router.refresh();
  }

  if (mode === "idle") {
    return (
      <div className="mt-3 grid grid-cols-2 gap-2 border-t border-border pt-3">
        <Button variant="primary" fullWidth className="!py-2.5 !text-[14px]" onClick={() => setMode("pay")}>
          <Check size={16} />
          Mark paid
        </Button>
        <Button variant="danger" fullWidth className="!py-2.5 !text-[14px]" onClick={() => setMode("reject")}>
          <X size={16} />
          Reject &amp; refund
        </Button>
      </div>
    );
  }

  return (
    <div className="mt-3 flex flex-col gap-3 border-t border-border pt-3">
      <TextField
        autoFocus
        label={mode === "pay" ? "Bank transfer reference" : "Reason for rejecting"}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={mode === "pay" ? "e.g. the transfer reference from your bank" : "Tell the customer why"}
      />
      {error && <ErrorText>{error}</ErrorText>}
      <div className="grid grid-cols-2 gap-2">
        <Button variant={mode === "pay" ? "primary" : "danger"} fullWidth className="!py-2.5 !text-[14px]" onClick={submit} disabled={loading}>
          {loading ? "Processing…" : mode === "pay" ? "Confirm payout" : "Confirm rejection"}
        </Button>
        <Button variant="secondary" fullWidth className="!py-2.5 !text-[14px]" onClick={() => { setMode("idle"); setValue(""); setError(null); }}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
