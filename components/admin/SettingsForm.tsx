"use client";

import { useState } from "react";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import type { PlatformSettings, ServiceAvailability } from "@/lib/settings/service";

const SERVICES = ["DATA", "AIRTIME", "ELECTRICITY", "CABLE", "GIVEAWAY"] as const;
const STATES: ServiceAvailability[] = ["ACTIVE", "PAUSED", "MAINTENANCE"];

// [key, label, isMoney]
const LIMIT_FIELDS = [
  ["minFundingKobo", "Minimum wallet funding (₦)", true],
  ["maxFundingKobo", "Maximum wallet funding (₦)", true],
  ["dailySpendKobo", "Daily spend limit per user (₦)", true],
  ["maxTransactionsPerHour", "Max transactions per hour per user", false],
  ["giveawayMaxRecipients", "Max Giveaway recipients", false],
  ["giveawayPinThresholdKobo", "Giveaway total that requires PIN (₦)", true],
  ["minWithdrawalKobo", "Minimum withdrawal (₦)", true],
  ["maxWithdrawalKobo", "Maximum withdrawal (₦)", true],
  ["lowBalanceThresholdKobo", "Low-balance webhook threshold (₦)", true],
] as const;

export function SettingsForm({ initial }: { initial: PlatformSettings }) {
  const [s, setS] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function save() {
    setSaving(true);
    setMessage(null);
    const res = await fetch("/api/admin/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(s),
    });
    const data = await res.json();
    setSaving(false);
    if (!res.ok) {
      setMessage({ ok: false, text: data.error ?? "Couldn't save" });
      return;
    }
    setS(data);
    setMessage({ ok: true, text: "Saved. Changes take effect within about 15 seconds." });
  }

  return (
    <div className="flex flex-col gap-5">
      <GlassCard className={s.maintenance.enabled ? "border-danger/50" : ""}>
        <label className="flex items-center justify-between text-[14px] font-medium">
          Maintenance mode
          <input
            type="checkbox"
            checked={s.maintenance.enabled}
            onChange={(e) => setS({ ...s, maintenance: { ...s.maintenance, enabled: e.target.checked } })}
          />
        </label>
        <p className="mt-1 text-[12px] text-ink-faint">
          Pauses every purchase and Giveaway. Wallet, history, receipts and support keep working.
        </p>
        <input
          value={s.maintenance.message}
          maxLength={280}
          onChange={(e) => setS({ ...s, maintenance: { ...s.maintenance, message: e.target.value } })}
          className="mt-3 w-full border-t border-border bg-transparent pt-3 text-[13px] text-ink outline-none"
        />
      </GlassCard>

      <GlassCard className="flex flex-col gap-3">
        <p className="text-[13px] text-ink-muted">Service availability</p>
        {SERVICES.map((svc) => (
          <div key={svc} className="flex items-center justify-between text-[14px]">
            <span>{svc.charAt(0) + svc.slice(1).toLowerCase()}</span>
            <select
              value={s.services[svc]}
              onChange={(e) => setS({ ...s, services: { ...s.services, [svc]: e.target.value as ServiceAvailability } })}
              className="appearance-none rounded-pill border border-border-strong bg-transparent px-3 py-1 text-[13px] outline-none"
            >
              {STATES.map((st) => (
                <option key={st} value={st} className="bg-bg-elevated">
                  {st}
                </option>
              ))}
            </select>
          </div>
        ))}
      </GlassCard>

      <GlassCard className="flex flex-col gap-3">
        <p className="text-[13px] text-ink-muted">Limits</p>
        {LIMIT_FIELDS.map(([key, label, money]) => (
          <label key={key} className="flex items-center justify-between gap-3 text-[13px]">
            <span className="text-ink-muted">{label}</span>
            <input
              type="number"
              value={money ? s.limits[key] / 100 : s.limits[key]}
              onChange={(e) => {
                const n = Number(e.target.value);
                setS({ ...s, limits: { ...s.limits, [key]: money ? Math.round(n * 100) : Math.round(n) } });
              }}
              className="w-32 rounded-pill border border-border-strong bg-transparent px-3 py-1 text-right outline-none"
            />
          </label>
        ))}
        <label className="flex items-center justify-between border-t border-border pt-3 text-[14px] font-medium">
          Allow withdrawals
          <input
            type="checkbox"
            checked={s.limits.withdrawalsEnabled}
            onChange={(e) => setS({ ...s, limits: { ...s.limits, withdrawalsEnabled: e.target.checked } })}
          />
        </label>
        <p className="text-[12px] text-ink-faint">
          Off by default. Enabling cash-out is a compliance decision (KYC/AML/licensing) — confirm before turning it on.
        </p>
      </GlassCard>

      {message && <p className={`text-[13px] ${message.ok ? "text-emerald" : "text-danger"}`}>{message.text}</p>}
      <Button onClick={save} disabled={saving}>
        {saving ? "Saving…" : "Save settings"}
      </Button>
    </div>
  );
}
