"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { ErrorText, TextField } from "./ui";
import { safeFetch, friendlyError } from "@/lib/errors/client";

export function UserActions({ userId, status, walletFrozen }: { userId: string; status: string; walletFrozen: boolean }) {
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function apply(patch: Record<string, unknown>) {
    if (reason.trim().length < 3) return setError("Enter a reason (at least 3 characters)");
    setLoading(true);
    setError(null);
    const res = await safeFetch(`/api/admin/users/${userId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...patch, reason }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) return setError(friendlyError(res.status, data, "Couldn't apply this action"));
    setReason("");
    router.refresh();
  }

  return (
    <GlassCard className="flex flex-col gap-3">
      <TextField
        aria-label="Reason"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder="Reason (recorded in the audit log)"
        hint="Required for every action."
      />
      {error && <ErrorText>{error}</ErrorText>}
      <div className="grid gap-2 sm:grid-cols-2">
        {status === "ACTIVE" ? (
          <Button variant="danger" fullWidth onClick={() => apply({ status: "SUSPENDED" })} disabled={loading}>
            Suspend account
          </Button>
        ) : (
          <Button variant="secondary" fullWidth onClick={() => apply({ status: "ACTIVE" })} disabled={loading}>
            Reinstate account
          </Button>
        )}
        <Button
          variant={walletFrozen ? "secondary" : "danger"}
          fullWidth
          onClick={() => apply({ walletFrozen: !walletFrozen })}
          disabled={loading}
        >
          {walletFrozen ? "Unfreeze wallet" : "Freeze wallet"}
        </Button>
      </div>
    </GlassCard>
  );
}
