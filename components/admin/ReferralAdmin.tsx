"use client";

import { useState } from "react";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { ErrorText, SectionTitle, SelectField, Toggle } from "./ui";
import { safeFetch, friendlyError } from "@/lib/errors/client";

interface Program {
  enabled: boolean;
  rewardSc: number;
  maxRewardsPerReferrer: number;
}

interface ReferralRow {
  id: string;
  status: string;
  rewardSc: number;
  rewardedAt: string | null;
  createdAt: string;
  referrerEmail: string | null;
  refereeEmail: string | null;
}

type Msg = { ok: boolean; text: string } | null;

export function ReferralAdmin({ initialProgram, initialReferrals }: { initialProgram: Program; initialReferrals: ReferralRow[] }) {
  return (
    <div className="flex flex-col gap-6">
      <ProgramForm initial={initialProgram} />
      <ScForm />
      <ReferralList rows={initialReferrals} />
    </div>
  );
}

function ProgramForm({ initial }: { initial: Program }) {
  const [p, setP] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);

  async function save() {
    setSaving(true);
    setMsg(null);
    const res = await safeFetch("/api/admin/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ referrals: p }),
    });
    const data = await res.json();
    setSaving(false);
    if (!res.ok) return setMsg({ ok: false, text: friendlyError(res.status, data, "Couldn't save") });
    setP(data.referrals);
    setMsg({ ok: true, text: "Saved. Applies to referrals not yet rewarded." });
  }

  return (
    <GlassCard className="flex flex-col gap-4">
      <SectionTitle>Referral program</SectionTitle>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[14px] font-medium">Program on</p>
          <p className="text-[12px] text-ink-faint">Off means no new rewards are paid.</p>
        </div>
        <Toggle label="Referral program" checked={p.enabled} onChange={(v) => setP({ ...p, enabled: v })} />
      </div>
      <label className="flex flex-col gap-1.5">
        <span className="text-[12px] font-medium text-ink-muted">SC paid to the referrer (per referral)</span>
        <input
          type="number"
          min={0}
          value={p.rewardSc}
          onChange={(e) => setP({ ...p, rewardSc: Math.max(0, Math.floor(Number(e.target.value) || 0)) })}
          className="w-full rounded-tile border border-border-strong bg-surface-strong/60 px-3.5 py-2.5 text-[14px] text-ink outline-none focus:border-[#16bac6] focus:ring-2 focus:ring-[#16bac6]/30"
        />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="text-[12px] font-medium text-ink-muted">Maximum paid referrals per referrer</span>
        <input
          type="number"
          min={0}
          value={p.maxRewardsPerReferrer}
          onChange={(e) => setP({ ...p, maxRewardsPerReferrer: Math.max(0, Math.floor(Number(e.target.value) || 0)) })}
          className="w-full rounded-tile border border-border-strong bg-surface-strong/60 px-3.5 py-2.5 text-[14px] text-ink outline-none focus:border-[#16bac6] focus:ring-2 focus:ring-[#16bac6]/30"
        />
      </label>
      <p className="text-[12px] text-ink-muted">A referrer is paid when the person they referred makes their first successful purchase.</p>
      {msg && (msg.ok ? <p className="text-[13px] text-success">{msg.text}</p> : <ErrorText>{msg.text}</ErrorText>)}
      <Button fullWidth onClick={save} disabled={saving}>
        {saving ? "Saving…" : "Save program"}
      </Button>
    </GlassCard>
  );
}

const ACTIONS = [
  { value: "GRANT", label: "Grant SC" },
  { value: "REVOKE", label: "Revoke SC" },
  { value: "FREEZE", label: "Freeze SC spending" },
  { value: "UNFREEZE", label: "Unfreeze SC spending" },
] as const;

function ScForm() {
  const [email, setEmail] = useState("");
  const [action, setAction] = useState<(typeof ACTIONS)[number]["value"]>("GRANT");
  const [amountSc, setAmountSc] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);

  const needsAmount = action === "GRANT" || action === "REVOKE";

  async function submit() {
    setSaving(true);
    setMsg(null);
    const res = await safeFetch("/api/admin/referrals/sc", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email,
        action,
        reason,
        amountSc: needsAmount ? Number(amountSc) : undefined,
        // A fresh key per submission, so a double-tap can't apply the change twice.
        idempotencyKey: needsAmount ? crypto.randomUUID() : undefined,
      }),
    });
    const data = await res.json();
    setSaving(false);
    if (!res.ok) return setMsg({ ok: false, text: friendlyError(res.status, data, "Couldn't apply this change") });
    setMsg({ ok: true, text: needsAmount ? `Done. New balance: ${data.balanceAfterSc} SC.` : "Done." });
    setAmountSc("");
    setReason("");
  }

  return (
    <GlassCard className="flex flex-col gap-4">
      <SectionTitle>Manage a user&apos;s SC</SectionTitle>
      <label className="flex flex-col gap-1.5">
        <span className="text-[12px] font-medium text-ink-muted">User&apos;s email</span>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full rounded-tile border border-border-strong bg-surface-strong/60 px-3.5 py-2.5 text-[14px] text-ink outline-none focus:border-[#16bac6] focus:ring-2 focus:ring-[#16bac6]/30"
        />
      </label>
      <SelectField
        aria-label="Action"
        value={action}
        onChange={(e) => setAction(e.target.value as (typeof ACTIONS)[number]["value"])}
      >
        {ACTIONS.map((a) => (
          <option key={a.value} value={a.value}>
            {a.label}
          </option>
        ))}
      </SelectField>
      {needsAmount && (
        <label className="flex flex-col gap-1.5">
          <span className="text-[12px] font-medium text-ink-muted">Amount (SC)</span>
          <input
            type="number"
            min={1}
            value={amountSc}
            onChange={(e) => setAmountSc(e.target.value)}
            className="w-full rounded-tile border border-border-strong bg-surface-strong/60 px-3.5 py-2.5 text-[14px] text-ink outline-none focus:border-[#16bac6] focus:ring-2 focus:ring-[#16bac6]/30"
          />
        </label>
      )}
      <label className="flex flex-col gap-1.5">
        <span className="text-[12px] font-medium text-ink-muted">Reason (shown in the audit log)</span>
        <input
          value={reason}
          maxLength={280}
          onChange={(e) => setReason(e.target.value)}
          className="w-full rounded-tile border border-border-strong bg-surface-strong/60 px-3.5 py-2.5 text-[14px] text-ink outline-none focus:border-[#16bac6] focus:ring-2 focus:ring-[#16bac6]/30"
        />
      </label>
      {msg && (msg.ok ? <p className="text-[13px] text-success">{msg.text}</p> : <ErrorText>{msg.text}</ErrorText>)}
      <Button fullWidth onClick={submit} disabled={saving || !email || reason.trim().length < 5 || (needsAmount && !Number(amountSc))}>
        {saving ? "Applying…" : "Apply"}
      </Button>
    </GlassCard>
  );
}

function ReferralList({ rows }: { rows: ReferralRow[] }) {
  return (
    <GlassCard className="flex flex-col gap-3">
      <SectionTitle>Recent referrals</SectionTitle>
      {rows.length === 0 && <p className="text-[13px] text-ink-muted">No referrals yet.</p>}
      {rows.map((r) => (
        <div key={r.id} className="flex flex-col gap-0.5 border-t border-border pt-3 first:border-t-0 first:pt-0">
          <p className="text-[13px] font-medium">
            {r.referrerEmail ?? "Unknown"} referred {r.refereeEmail ?? "Unknown"}
          </p>
          <p className="text-[12px] text-ink-faint">
            {r.status === "REWARDED" ? `Rewarded ${r.rewardSc} SC` : "Waiting for first purchase"} · {new Date(r.createdAt).toLocaleDateString("en-NG")}
          </p>
        </div>
      ))}
    </GlassCard>
  );
}
