"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { Field, FormNotice } from "@/components/ui/Field";
import { friendlyError, safeFetch } from "@/lib/errors/client";
import { formatNaira } from "@/lib/wallet/money";

const GRACE_DAYS = 30;

/** Asks for the password (and a forfeit confirmation when there is a wallet balance), then schedules deletion. */
export function DeleteAccountForm({ balanceKobo }: { balanceKobo: number }) {
  const [password, setPassword] = useState("");
  const [acknowledged, setAcknowledged] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ kind: "error" | "success"; text: string } | null>(null);

  const hasBalance = balanceKobo > 0;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setNotice(null);
    if (hasBalance && !acknowledged) {
      setNotice({ kind: "error", text: "Tick the box to confirm your wallet balance will be lost." });
      return;
    }
    const ok = window.confirm(
      `Delete your account? It will be deleted in ${GRACE_DAYS} days. Sign in again before then to cancel.`
    );
    if (!ok) return;

    setSaving(true);
    const res = await safeFetch("/api/account/delete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password, acknowledgedForfeit: hasBalance && acknowledged }),
    });
    const data = await res.json().catch(() => null);
    setSaving(false);
    if (!res.ok) {
      setNotice({ kind: "error", text: friendlyError(res.status, data, "We couldn't schedule your account deletion") });
      return;
    }
    setPassword("");
    setNotice({
      kind: "success",
      text: `Deletion scheduled. Sign in within ${GRACE_DAYS} days to cancel it.`,
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <GlassCard className="flex flex-col gap-3">
        <div className="flex gap-3 rounded-tile bg-danger-soft p-4 text-danger">
          <Trash2 size={20} className="mt-0.5 shrink-0" />
          <p className="text-[13px] leading-relaxed">
            Deleting your account removes your personal details and closes your login. Transaction amounts and dates are kept for our records.
          </p>
        </div>
        <p className="text-[13px] text-ink-muted">
          Your account stays active for {GRACE_DAYS} days after you ask. Sign in during that time to cancel.
        </p>

        {hasBalance ? (
          <label className="flex cursor-pointer items-start gap-3 rounded-tile border border-border bg-surface p-4">
            <input
              type="checkbox"
              checked={acknowledged}
              onChange={(e) => setAcknowledged(e.target.checked)}
              className="mt-0.5 h-5 w-5 accent-accent"
            />
            <span className="text-[13px] font-semibold text-ink">
              My wallet balance of {formatNaira(balanceKobo)} will be lost when the account is deleted.
            </span>
          </label>
        ) : null}

        <Field
          label="Your password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {notice ? <FormNotice kind={notice.kind}>{notice.text}</FormNotice> : null}
        <Button type="submit" variant="danger" fullWidth disabled={saving || !password}>
          {saving ? "Scheduling…" : "Delete my account"}
        </Button>
      </GlassCard>
    </form>
  );
}
