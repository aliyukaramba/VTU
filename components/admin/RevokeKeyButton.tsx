"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Ban } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ErrorText, TextField } from "./ui";
import { safeFetch, friendlyError } from "@/lib/errors/client";

export function RevokeKeyButton({ clientId, keyId, keyPrefix }: { clientId: string; keyId: string; keyPrefix: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function revoke() {
    if (reason.trim().length < 3) return setError("Enter a reason (at least 3 characters)");
    setLoading(true);
    setError(null);
    const res = await safeFetch(`/api/admin/api-clients/${clientId}/keys/${keyId}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason }),
    });
    const data = await res.json().catch(() => ({}));
    setLoading(false);
    if (!res.ok) return setError(friendlyError(res.status, data, "Couldn't revoke this key"));
    router.refresh();
  }

  if (!open) {
    return (
      <Button variant="danger" className="!py-2 !text-[13px]" onClick={() => setOpen(true)}>
        <Ban size={14} />
        Revoke key
      </Button>
    );
  }

  return (
    <div className="flex flex-col gap-3 rounded-tile bg-danger-soft/60 p-3">
      <p className="text-[12px] text-ink-muted">
        <span className="font-semibold">{keyPrefix}…</span> stops working immediately and can&apos;t be restored. The business must issue a new key.
      </p>
      <TextField aria-label="Reason for revoking" autoFocus value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (recorded in the audit log)" />
      {error && <ErrorText>{error}</ErrorText>}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="danger" fullWidth className="!py-2.5 !text-[14px]" onClick={revoke} disabled={loading}>
          {loading ? "Revoking…" : "Revoke now"}
        </Button>
        <Button
          variant="secondary"
          fullWidth
          className="!py-2.5 !text-[14px]"
          onClick={() => {
            setOpen(false);
            setReason("");
            setError(null);
          }}
        >
          Cancel
        </Button>
      </div>
    </div>
  );
}
