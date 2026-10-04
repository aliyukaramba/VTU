"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldOff } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { friendlyError, safeFetch } from "@/lib/errors/client";
import { ErrorText, TextField } from "./ui";

export function ResetTwoFactorButton({ userId }: { userId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function reset() {
    if (reason.trim().length < 5) return setError("Add a short reason (at least 5 characters).");
    setLoading(true);
    setError(null);
    const res = await safeFetch(`/api/admin/team/${userId}/two-factor`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) return setError(friendlyError(res.status, data, "We couldn't reset two-factor"));
    setOpen(false);
    setReason("");
    router.refresh();
  }

  if (!open) {
    return (
      <Button variant="secondary" fullWidth className="!py-2.5 !text-[14px]" onClick={() => setOpen(true)}>
        <ShieldOff size={15} />
        Reset two-factor
      </Button>
    );
  }

  return (
    <div className="flex flex-col gap-3 rounded-tile border border-border-strong p-3">
      <p className="text-[13px]">
        This turns two-factor off for this person so they can sign in with just their password and set it up again. Only do this after you&apos;ve confirmed it&apos;s really them.
      </p>
      <TextField aria-label="Reason" autoFocus value={reason} onChange={(e) => setReason(e.target.value)} placeholder="How did you confirm who they are? (audit log)" />
      {error && <ErrorText>{error}</ErrorText>}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="danger" fullWidth className="!py-2.5 !text-[14px]" onClick={reset} disabled={loading}>
          {loading ? "Resetting…" : "Reset it"}
        </Button>
        <Button variant="secondary" fullWidth className="!py-2.5 !text-[14px]" onClick={() => { setOpen(false); setReason(""); setError(null); }} disabled={loading}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
