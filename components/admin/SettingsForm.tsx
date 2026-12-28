"use client";

import { useState } from "react";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { Construction } from "lucide-react";
import { ErrorText, SectionTitle, SelectField, TextField, Toggle } from "./ui";
import { IconTile } from "@/components/ui/IconTile";
import type { PlatformSettings, ServiceAvailability } from "@/lib/settings/service";
import { safeFetch, friendlyError } from "@/lib/errors/client";

const SERVICES = ["DATA", "AIRTIME", "ELECTRICITY", "CABLE", "GIVEAWAY"] as const;
const STATES: ServiceAvailability[] = ["ACTIVE", "PAUSED", "MAINTENANCE"];

const SOCIAL_FIELDS = [
  ["whatsapp", "WhatsApp channel or group link"],
  ["instagram", "Instagram profile link"],
  ["facebook", "Facebook page link"],
  ["x", "X (Twitter) profile link"],
] as const;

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
    const res = await safeFetch("/api/admin/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(s),
    });
    const data = await res.json();
    setSaving(false);
    if (!res.ok) {
      setMessage({ ok: false, text: friendlyError(res.status, data, "Couldn't save") });
      return;
    }
    setS(data);
    setMessage({ ok: true, text: "Saved. Changes take effect within about 15 seconds." });
  }

  const stateLabel = (st: ServiceAvailability) => st.charAt(0) + st.slice(1).toLowerCase();

  return (
    <div className="flex flex-col gap-6">
      <GlassCard className={s.maintenance.enabled ? "border-danger/40" : ""}>
        <div className="flex items-center gap-3">
          <IconTile icon={Construction} tone={s.maintenance.enabled ? "rose" : "amber"} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-semibold">Maintenance mode</p>
            <p className="text-[12px] text-ink-faint">{s.maintenance.enabled ? "Purchases are paused right now" : "Everything is running normally"}</p>
          </div>
          <Toggle
            label="Maintenance mode"
            checked={s.maintenance.enabled}
            onChange={(v) => setS({ ...s, maintenance: { ...s.maintenance, enabled: v } })}
          />
        </div>
        <p className="mt-3 text-[12px] text-ink-muted">
          Pauses every purchase and Giveaway. Wallet, history, receipts and support keep working.
        </p>
        <label className="mt-3 flex flex-col gap-1.5 border-t border-border pt-3">
          <span className="text-[12px] font-medium text-ink-muted">Message shown to customers</span>
          <input
            value={s.maintenance.message}
            maxLength={280}
            onChange={(e) => setS({ ...s, maintenance: { ...s.maintenance, message: e.target.value } })}
            className="w-full rounded-tile border border-border-strong bg-surface-strong/60 px-3.5 py-2.5 text-[14px] text-ink outline-none focus:border-[#16bac6] focus:ring-2 focus:ring-[#16bac6]/30"
          />
        </label>
      </GlassCard>

      <section>
        <SectionTitle>Service availability</SectionTitle>
        <GlassCard className="divide-y divide-border !p-0">
          {SERVICES.map((svc) => (
            <div key={svc} className="flex items-center justify-between gap-3 px-4 py-3">
              <span className="text-[14px] font-medium">{svc.charAt(0) + svc.slice(1).toLowerCase()}</span>
              <SelectField
                aria-label={`${svc} availability`}
                value={s.services[svc]}
                onChange={(e) => setS({ ...s, services: { ...s.services, [svc]: e.target.value as ServiceAvailability } })}
                className="!w-auto !rounded-pill !py-1.5 !text-[13px] font-medium"
              >
                {STATES.map((st) => (
                  <option key={st} value={st}>
                    {stateLabel(st)}
                  </option>
                ))}
              </SelectField>
            </div>
          ))}
        </GlassCard>
      </section>

      <section>
        <SectionTitle>Limits</SectionTitle>
        <GlassCard className="divide-y divide-border !p-0">
          {LIMIT_FIELDS.map(([key, label, money]) => (
            <label key={key} className="flex items-center justify-between gap-4 px-4 py-3">
              <span className="text-[13px] text-ink-muted">{label}</span>
              <input
                type="number"
                inputMode="numeric"
                value={money ? s.limits[key] / 100 : s.limits[key]}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  setS({ ...s, limits: { ...s.limits, [key]: money ? Math.round(n * 100) : Math.round(n) } });
                }}
                className="w-28 shrink-0 rounded-tile border border-border-strong bg-surface-strong/60 px-3 py-2 text-right text-[14px] font-semibold outline-none focus:border-[#16bac6] focus:ring-2 focus:ring-[#16bac6]/30"
              />
            </label>
          ))}
        </GlassCard>
      </section>

      <section>
        <SectionTitle>Follow us links</SectionTitle>
        <GlassCard className="flex flex-col gap-4">
          <p className="text-[12px] text-ink-muted">
            Shown on the mobile home screen. Leave a link empty to hide its button. Links must start with https://.
          </p>
          {SOCIAL_FIELDS.map(([key, label]) => (
            <TextField
              key={key}
              label={label}
              type="url"
              placeholder="https://"
              value={s.social[key]}
              maxLength={500}
              onChange={(e) => setS({ ...s, social: { ...s.social, [key]: e.target.value } })}
            />
          ))}
        </GlassCard>
      </section>

      <GlassCard>
        <div className="flex items-center justify-between gap-3">
          <p className="text-[14px] font-semibold">Allow withdrawals</p>
          <Toggle
            label="Allow withdrawals"
            checked={s.limits.withdrawalsEnabled}
            onChange={(v) => setS({ ...s, limits: { ...s.limits, withdrawalsEnabled: v } })}
          />
        </div>
        <p className="mt-2 text-[12px] text-ink-muted">
          Off by default. Enabling cash-out is a compliance decision (KYC/AML/licensing) — confirm before turning it on.
        </p>
      </GlassCard>

      <section>
        <SectionTitle>Welcome</SectionTitle>
        <GlassCard className="flex flex-col gap-5">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[14px] font-semibold">Welcome popup</p>
              <p className="text-[12px] text-ink-faint">Shown once in the middle of the app, from 3 days to 14 days after signup.</p>
            </div>
            <Toggle
              label="Welcome popup"
              checked={s.welcome.popupEnabled}
              onChange={(v) => setS({ ...s, welcome: { ...s.welcome, popupEnabled: v } })}
            />
          </div>
          <TextField
            label="Popup title"
            maxLength={80}
            value={s.welcome.popupTitle}
            onChange={(e) => setS({ ...s, welcome: { ...s.welcome, popupTitle: e.target.value } })}
          />
          <TextField
            label="Popup message"
            maxLength={400}
            value={s.welcome.popupMessage}
            onChange={(e) => setS({ ...s, welcome: { ...s.welcome, popupMessage: e.target.value } })}
          />
          <div className="flex items-center justify-between gap-3 border-t border-border pt-4">
            <div className="min-w-0">
              <p className="text-[14px] font-semibold">Welcome bonus (SC)</p>
              <p className="text-[12px] text-ink-faint">New accounts see a Claim button in the welcome popup. Each account can claim it once.</p>
            </div>
            <Toggle
              label="Welcome bonus"
              checked={s.welcome.bonusEnabled}
              onChange={(v) => setS({ ...s, welcome: { ...s.welcome, bonusEnabled: v } })}
            />
          </div>
          <TextField
            label="Bonus amount (SC, 1 SC = ₦1)"
            type="number"
            min={0}
            max={10000}
            value={s.welcome.bonusSc}
            onChange={(e) => setS({ ...s, welcome: { ...s.welcome, bonusSc: Number(e.target.value) || 0 } })}
          />
          <p className="text-[12px] text-ink-muted">
            New accounts can claim it from 3 to 14 days after signup. Turning it off hides the claim button, but SC already claimed stays in the wallet.
          </p>
        </GlassCard>
      </section>

      {message && (message.ok ? (
        <p role="status" className="rounded-tile bg-emerald-soft px-3 py-2 text-[13px] text-emerald">{message.text}</p>
      ) : (
        <ErrorText>{message.text}</ErrorText>
      ))}
      <Button onClick={save} disabled={saving} fullWidth>
        {saving ? "Saving…" : "Save settings"}
      </Button>
    </div>
  );
}
