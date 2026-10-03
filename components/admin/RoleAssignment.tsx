"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock } from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { ErrorText, Pill, TextField } from "./ui";
import { safeFetch, friendlyError } from "@/lib/errors/client";

export interface RoleView {
  key: string;
  description: string;
  cliOnly: boolean;
  permissions: { key: string; description: string }[];
}

const label = (key: string) => key.replace(/_/g, " ").toLowerCase().replace(/^./, (c) => c.toUpperCase());

export function RoleAssignment({
  userId,
  roles,
  held,
  isSelf,
  canAssign,
}: {
  userId: string;
  roles: RoleView[];
  held: string[];
  isSelf: boolean;
  canAssign: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function close() {
    setOpen(null);
    setReason("");
    setError(null);
  }

  async function apply(roleKey: string, has: boolean) {
    if (reason.trim().length < 5) return setError("Enter a reason (at least 5 characters).");
    setLoading(true);
    setError(null);
    const res = has
      ? await safeFetch(`/api/admin/team/${userId}/roles/${roleKey}`, {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason }),
        })
      : await safeFetch(`/api/admin/team/${userId}/roles`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ roleKey, reason }),
        });
    const data = await res.json().catch(() => ({}));
    setLoading(false);
    if (!res.ok) return setError(friendlyError(res.status, data, "Couldn't change this role."));
    close();
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-3">
      {isSelf && <p className="rounded-tile bg-warn-soft px-3 py-2 text-[13px] text-warn">This is your own account. Another admin has to change your roles.</p>}
      {roles.map((r) => {
        const has = held.includes(r.key);
        const editing = open === r.key;
        return (
          <GlassCard key={r.key} className="flex flex-col gap-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[15px] font-semibold">{label(r.key)}</p>
                <p className="text-[12px] text-ink-muted">{r.description}</p>
              </div>
              <Pill tone={has ? "ok" : "muted"}>{has ? "Has role" : "Not assigned"}</Pill>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {r.permissions.map((p) => (
                <span key={p.key} title={p.description} className="rounded-pill bg-surface-strong px-2.5 py-1 text-[11px] font-medium text-ink-muted">
                  {label(p.key)}
                </span>
              ))}
            </div>

            {r.cliOnly ? (
              <p className="inline-flex items-center gap-1.5 text-[12px] text-ink-faint">
                <Lock size={13} />
                Granted from the command line only: <code className="rounded bg-surface-strong px-1">npm run db:make-admin</code>
              </p>
            ) : !canAssign || isSelf ? null : editing ? (
              <div className="flex flex-col gap-3 rounded-tile border border-border-strong p-3">
                <p className="text-[13px]">
                  {has ? (
                    <>Remove <span className="font-semibold">{label(r.key)}</span>? They lose these permissions immediately.</>
                  ) : (
                    <>Give <span className="font-semibold">{label(r.key)}</span>? They get these permissions immediately.</>
                  )}
                </p>
                <TextField aria-label="Reason" autoFocus value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (recorded in the audit log)" />
                {error && <ErrorText>{error}</ErrorText>}
                <div className="grid grid-cols-2 gap-2">
                  <Button variant={has ? "danger" : "primary"} fullWidth className="!py-2.5 !text-[14px]" onClick={() => apply(r.key, has)} disabled={loading}>
                    {loading ? "Applying…" : has ? "Remove role" : "Grant role"}
                  </Button>
                  <Button variant="secondary" fullWidth className="!py-2.5 !text-[14px]" onClick={close} disabled={loading}>
                    Cancel
                  </Button>
                </div>
              </div>
            ) : (
              <Button variant={has ? "secondary" : "primary"} fullWidth className="!py-2.5 !text-[14px]" onClick={() => { close(); setOpen(r.key); }}>
                {has ? "Remove role" : "Grant role"}
              </Button>
            )}
          </GlassCard>
        );
      })}
    </div>
  );
}
