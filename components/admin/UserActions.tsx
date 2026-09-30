"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";

export function UserActions({ userId, status, walletFrozen }: { userId: string; status: string; walletFrozen: boolean }) {
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function apply(patch: Record<string, unknown>) {
    if (reason.trim().length < 3) return setError("Enter a reason (at least 3 characters)");
    setLoading(true);
    setError(null);
    const res = await fetch(`/api/admin/users/${userId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...patch, reason }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) return setError(data.error ?? "Couldn't apply this action");
    setReason("");
    router.refresh();
  }

  return (
    <GlassCard className="flex flex-col gap-3">
      <input
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder="Reason (recorded in the audit log)"
        className="bg-transparent text-[14px] text-ink outline-none placeholder:text-ink-faint"
      />
      {error && <p className="text-[13px] text-danger">{error}</p>}
      <div className="flex flex-wrap gap-2">
        {status === "ACTIVE" ? (
          <Button variant="danger" onClick={() => apply({ status: "SUSPENDED" })} disabled={loading}>
            Suspend account
          </Button>
        ) : (
          <Button variant="secondary" onClick={() => apply({ status: "ACTIVE" })} disabled={loading}>
            Reinstate account
          </Button>
        )}
        <Button
          variant={walletFrozen ? "secondary" : "danger"}
          onClick={() => apply({ walletFrozen: !walletFrozen })}
          disabled={loading}
        >
          {walletFrozen ? "Unfreeze wallet" : "Freeze wallet"}
        </Button>
      </div>
    </GlassCard>
  );
}
