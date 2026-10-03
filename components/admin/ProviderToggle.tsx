"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Power } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ErrorText, TextField } from "./ui";
import { safeFetch, friendlyError } from "@/lib/errors/client";

export function ProviderToggle({ providerId, name, isEnabled }: { providerId: string; name: string; isEnabled: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function apply() {
    if (reason.trim().length < 5) return setError("Enter a reason (at least 5 characters).");
    setLoading(true);
    setError(null);
    const res = await safeFetch(`/api/admin/providers/${providerId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isEnabled: !isEnabled, reason }),
    });
    const data = await res.json().catch(() => ({}));
    setLoading(false);
    if (!res.ok) return setError(friendlyError(res.status, data, "Couldn't change this provider."));
    setOpen(false);
    setReason("");
    router.refresh();
  }

  if (!open) {
    return (
      <Button variant={isEnabled ? "danger" : "primary"} fullWidth className="!py-2.5 !text-[14px]" onClick={() => setOpen(true)}>
        <Power size={15} />
        {isEnabled ? `Disable ${name}` : `Enable ${name}`}
      </Button>
    );
  }

  return (
    <div className="flex flex-col gap-3 rounded-tile border border-border-strong p-3">
      <p className="text-[13px]">
        {isEnabled ? (
          <>
            New purchases that use <span className="font-semibold">{name}</span> will be refused with &ldquo;temporarily unavailable&rdquo;, before anyone is charged. Purchases already in progress finish normally.
          </>
        ) : (
          <>
            Purchases that use <span className="font-semibold">{name}</span> will start working again within a few seconds.
          </>
        )}
      </p>
      <TextField aria-label="Reason" autoFocus value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (recorded in the audit log)" />
      {error && <ErrorText>{error}</ErrorText>}
      <div className="grid grid-cols-2 gap-2">
        <Button variant={isEnabled ? "danger" : "primary"} fullWidth className="!py-2.5 !text-[14px]" onClick={apply} disabled={loading}>
          {loading ? "Applying…" : "Confirm"}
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
