"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { ErrorText, TextField } from "./ui";
import { safeFetch } from "@/lib/errors/client";

export function ApiClientActions({
  clientId,
  isActive,
  rateLimitPerMinute,
  ipAllowlist,
}: {
  clientId: string;
  isActive: boolean;
  rateLimitPerMinute: number;
  ipAllowlist: string[];
}) {
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [rate, setRate] = useState(String(rateLimitPerMinute));
  const [ips, setIps] = useState(ipAllowlist.join(", "));
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function apply(patch: Record<string, unknown>, success: string) {
    if (reason.trim().length < 3) return setError("Enter a reason (at least 3 characters)");
    setLoading(true);
    setError(null);
    setDone(null);
    const res = await safeFetch(`/api/admin/api-clients/${clientId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...patch, reason }),
    });
    const data = await res.json().catch(() => ({}));
    setLoading(false);
    if (!res.ok) {
      const detail = data.details ? Object.values(data.details).flat().join(" ") : "";
      return setError(data.error ? `${data.error}${detail ? `: ${detail}` : ""}` : "Couldn't apply this change");
    }
    setReason("");
    setDone(success);
    router.refresh();
  }

  function saveLimits() {
    const n = Number(rate);
    if (!Number.isInteger(n) || n < 1) return setError("Rate limit must be a whole number of at least 1");
    const list = ips
      .split(/[\s,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    void apply({ rateLimitPerMinute: n, ipAllowlist: list }, "Limits updated.");
  }

  return (
    <GlassCard className="flex flex-col gap-4">
      <TextField
        label="Reason"
        aria-label="Reason"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder="Recorded in the audit log"
        hint="Required for every change on this page."
      />

      <div className="grid gap-3 border-t border-border pt-4">
        <TextField label="Requests per minute" type="number" inputMode="numeric" min={1} value={rate} onChange={(e) => setRate(e.target.value)} />
        <TextField
          label="IP allowlist"
          value={ips}
          onChange={(e) => setIps(e.target.value)}
          placeholder="Empty means any IP"
          hint="Comma-separated IPv4/IPv6 addresses. A wrong list locks the client out until you fix it."
        />
        <Button variant="secondary" fullWidth onClick={saveLimits} disabled={loading}>
          Save limits
        </Button>
      </div>

      <div className="border-t border-border pt-4">
        {isActive ? (
          <Button variant="danger" fullWidth onClick={() => apply({ isActive: false }, "Client suspended. All its keys are blocked.")} disabled={loading}>
            Suspend client
          </Button>
        ) : (
          <Button variant="primary" fullWidth onClick={() => apply({ isActive: true }, "Client reactivated.")} disabled={loading}>
            Reactivate client
          </Button>
        )}
        <p className="mt-2 text-[12px] text-ink-faint">
          {isActive ? "Suspending blocks every key on this client at once, and you can undo it." : "Reactivating lets the client's active keys work again."}
        </p>
      </div>

      {error && <ErrorText>{error}</ErrorText>}
      {done && (
        <p role="status" className="rounded-tile bg-emerald-soft px-3 py-2 text-[13px] text-emerald">
          {done}
        </p>
      )}
    </GlassCard>
  );
}
