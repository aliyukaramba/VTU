"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { clsx } from "clsx";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { formatNaira } from "@/lib/wallet/money";
import { safeFetch, friendlyError } from "@/lib/errors/client";
import { ScPaymentField } from "@/components/referrals/ScPaymentField";
import { NetworkLogo } from "@/components/network/network-logo";
import { NetworkStatusBanner } from "@/components/ui/NetworkStatusBanner";
import { PlanTabs } from "@/components/data/plan-tabs";
import {
  GROUP_ORDER,
  PLAN_GROUP_LABEL,
  PLAN_KIND_LABEL,
  PLAN_KIND_ORDER,
  groupOf,
  planKind,
  type GroupKey,
  type PlanKind,
} from "@/lib/data/plan-groups";

const NETWORKS = ["MTN", "GLO", "AIRTEL", "9MOBILE"] as const;
const NETWORK_LABEL: Record<(typeof NETWORKS)[number], string> = { MTN: "MTN", GLO: "Glo", AIRTEL: "Airtel", "9MOBILE": "9mobile" };

interface Plan {
  id: string;
  name: string;
  capacity: string;
  validity: string;
  priceKobo: number;
  merchantPrice?: boolean;
}

export default function DataPurchasePage() {
  const router = useRouter();
  const [network, setNetwork] = useState<(typeof NETWORKS)[number]>("MTN");
  const [plans, setPlans] = useState<Plan[]>([]);
  const [selectedPlan, setSelectedPlan] = useState<Plan | null>(null);
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scAmount, setScAmount] = useState(0);
  const [kind, setKind] = useState<PlanKind>("gifting");
  const [group, setGroup] = useState<GroupKey | null>(null);
  const [pin, setPin] = useState("");
  const [pinRequired, setPinRequired] = useState(false);
  // Step 1 collects the network and phone number. Step 2 shows the plans once Next is pressed.
  const [step, setStep] = useState<"details" | "plans">("details");
  // One key per distinct purchase: a retry after a dropped connection reuses it, so it can't buy twice.
  const attempt = useRef<{ sig: string; key: string } | null>(null);

  useEffect(() => {
    setSelectedPlan(null);
    setGroup(null);
    safeFetch(`/api/data/plans?network=${network}`)
      .then((r) => r.json())
      .then((d) => setPlans(d.data ?? []))
      .catch(() => setPlans([]));
  }, [network]);

  // Only show the plan types and durations that have plans for this network.
  const kinds = PLAN_KIND_ORDER.filter((k) => plans.some((p) => planKind(p.name) === k));
  const activeKind = kinds.includes(kind) ? kind : (kinds[0] ?? kind);
  const kindPlans = plans.filter((p) => planKind(p.name) === activeKind);
  const groups = GROUP_ORDER.filter((g) => kindPlans.some((p) => groupOf(p.validity) === g));
  const activeGroup = group && groups.includes(group) ? group : groups[0];
  const shown = kindPlans.filter((p) => groupOf(p.validity) === activeGroup);

  async function handlePurchase() {
    if (!selectedPlan) return setError("Choose a data plan");
    if (phone.length < 10) return setError("Enter a valid phone number");

    setLoading(true);
    setError(null);

    const sig = `${selectedPlan.id}|${phone}|${scAmount}`;
    if (!attempt.current || attempt.current.sig !== sig) attempt.current = { sig, key: crypto.randomUUID() };

    try {
      const res = await safeFetch("/api/data/purchase", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": attempt.current.key },
        body: JSON.stringify({
          serviceProductId: selectedPlan.id,
          phoneNumber: phone,
          scAmount,
          transactionPin: pinRequired ? pin : undefined,
        }),
      });
      const data = await res.json();
      attempt.current = null;

      if (!res.ok) {
        if (data?.requiresPin) setPinRequired(true);
        setError(friendlyError(res.status, data, "Couldn't complete this purchase"));
        setLoading(false);
        return;
      }

      router.push(`/activity/${data.transactionId}`);
    } catch {
      setError("Something went wrong. Check your connection and try again.");
      setLoading(false);
    }
  }

  const canContinue = phone.replace(/\D/g, "").length >= 10;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Buy data" backHref="/dashboard" />
      <NetworkStatusBanner network={network} />

      {step === "details" ? (
        <>
          <div className="grid grid-cols-4 gap-2">
            {NETWORKS.map((n) => {
              const active = network === n;
              return (
                <button key={n} type="button" onClick={() => setNetwork(n)} aria-pressed={active} className="tap-scale flex flex-col items-center gap-2">
                  <span
                    className={clsx(
                      "flex h-14 w-14 items-center justify-center overflow-hidden rounded-full border-[3px] transition",
                      active ? "border-[#16bac6] shadow-[0_0_0_3px_rgba(22,186,198,0.25)]" : "border-transparent"
                    )}
                  >
                    <NetworkLogo network={n} />
                  </span>
                  <span className={clsx("text-[12px] font-semibold", active ? "text-accent" : "text-ink-muted")}>{NETWORK_LABEL[n]}</span>
                </button>
              );
            })}
          </div>

          <GlassCard>
            <label htmlFor="recipient-phone" className="text-[13px] text-ink-muted">Recipient phone number</label>
            <input
              id="recipient-phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="0801 234 5678"
              className="mt-2 w-full bg-transparent text-[18px] text-ink outline-none placeholder:text-ink-faint"
            />
          </GlassCard>

          <Button
            fullWidth
            disabled={!canContinue}
            onClick={() => {
              setError(null);
              setStep("plans");
            }}
          >
            Next
          </Button>
        </>
      ) : (
        <>
          <GlassCard className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[13px] text-ink-muted">Recipient</p>
              <p className="truncate text-[16px] font-medium">
                {phone} · {NETWORK_LABEL[network]}
              </p>
            </div>
            <button type="button" onClick={() => setStep("details")} className="shrink-0 text-[13px] font-semibold text-accent">
              Edit
            </button>
          </GlassCard>

          {kinds.length > 1 && (
            <PlanTabs
              label="Plan type"
              variant="segment"
              value={activeKind}
              onChange={setKind}
              options={kinds.map((k) => ({ value: k, label: PLAN_KIND_LABEL[k], count: plans.filter((p) => planKind(p.name) === k).length }))}
            />
          )}

          {groups.length > 0 && (
            <PlanTabs
              label="Plan duration"
              value={activeGroup ?? "daily"}
              onChange={setGroup}
              options={groups.map((g) => ({ value: g, label: PLAN_GROUP_LABEL[g], count: kindPlans.filter((p) => groupOf(p.validity) === g).length }))}
            />
          )}

          <div className="grid grid-cols-2 gap-3">
            {shown.map((plan) => (
              <button
                key={plan.id}
                onClick={() => setSelectedPlan(plan)}
                aria-pressed={selectedPlan?.id === plan.id}
                className={clsx(
                  "tap-scale glass-card flex flex-col items-start gap-1 px-4 py-3.5 text-left",
                  selectedPlan?.id === plan.id && "outline outline-2 outline-offset-2 outline-[#16bac6]"
                )}
              >
                <span className="font-display text-[16px] font-semibold">{plan.capacity}</span>
                <span className="text-[12px] text-ink-faint">{plan.validity}</span>
                <span className="mt-1 flex items-center gap-2 text-[14px] font-medium text-accent">
                  {formatNaira(plan.priceKobo)}
                  {plan.merchantPrice ? (
                    <span className="rounded-pill bg-emerald-soft px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald">Merchant</span>
                  ) : null}
                </span>
              </button>
            ))}
            {plans.length === 0 && (
              <p className="col-span-2 py-6 text-center text-[13px] text-ink-muted">No plans available for {NETWORK_LABEL[network]} right now.</p>
            )}
          </div>

          {selectedPlan && <ScPaymentField priceKobo={selectedPlan.priceKobo} onChange={setScAmount} />}

          {pinRequired && (
            <GlassCard>
              <label htmlFor="transaction-pin" className="text-[13px] text-ink-muted">Transaction PIN</label>
              <input
                id="transaction-pin"
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="••••"
                className="mt-2 w-full bg-transparent text-[18px] text-ink outline-none placeholder:text-ink-faint"
              />
            </GlassCard>
          )}

          {error && <p className="text-[13px] text-danger">{error}</p>}

          <Button fullWidth onClick={handlePurchase} disabled={loading || !selectedPlan}>
            {loading
              ? "Processing…"
              : selectedPlan
                ? scAmount * 100 >= selectedPlan.priceKobo
                  ? "Pay with SC"
                  : `Pay ${formatNaira(selectedPlan.priceKobo - scAmount * 100)}`
                : "Choose a plan"}
          </Button>
        </>
      )}
    </div>
  );
}
