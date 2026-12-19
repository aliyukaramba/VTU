"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { clsx } from "clsx";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { formatNaira } from "@/lib/wallet/money";
import { safeFetch, friendlyError } from "@/lib/errors/client";
import { NetworkLogo } from "@/components/network/network-logo";

const NETWORKS = ["MTN", "GLO", "AIRTEL", "9MOBILE"] as const;
const NETWORK_LABEL: Record<(typeof NETWORKS)[number], string> = { MTN: "MTN", GLO: "Glo", AIRTEL: "Airtel", "9MOBILE": "9mobile" };

interface Preview {
  recipientsFound: number;
  validCount: number;
  duplicateCount: number;
  invalidCount: number;
  totalAmountKobo: number;
  walletBalanceKobo: number;
  sufficientFunds: boolean;
}

interface Plan {
  id: string;
  capacity: string;
  priceKobo: number;
}

function GiveawayCreateForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const groupId = searchParams.get("groupId");
  const [groupName, setGroupName] = useState<string | null>(null);
  const [type, setType] = useState<"DATA" | "AIRTIME">("DATA");
  const [network, setNetwork] = useState<(typeof NETWORKS)[number]>("MTN");
  const [recipientInput, setRecipientInput] = useState("");
  const [amountPerRecipient, setAmountPerRecipient] = useState<number | "">("");
  const [plans, setPlans] = useState<Plan[]>([]);
  const [selectedPlan, setSelectedPlan] = useState<Plan | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  // One key per review. Confirm and PIN retries reuse it, so the server can't create the Giveaway twice.
  const [idemKey, setIdemKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [requiresPin, setRequiresPin] = useState(false);
  const [pin, setPin] = useState("");

  useEffect(() => {
    if (!groupId) return;
    safeFetch(`/api/groups/${groupId}`)
      .then((r) => r.json())
      .then((g: { name: string; members: { phoneNumber: string }[] }) => {
        setGroupName(g.name);
        setRecipientInput(g.members.map((m) => m.phoneNumber).join("\n"));
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupId]);

  useEffect(() => {
    if (type !== "DATA") return;
    safeFetch(`/api/data/plans?network=${network}`)
      .then((r) => r.json())
      .then((d) => setPlans(d.data ?? []))
      .catch(() => setPlans([]));
  }, [type, network]);

  const effectiveAmount = type === "DATA" ? selectedPlan?.priceKobo : amountPerRecipient ? amountPerRecipient * 100 : undefined;

  async function handlePreview() {
    if (!recipientInput.trim()) return setError("Paste at least one recipient number");
    if (!effectiveAmount) return setError(type === "DATA" ? "Choose a data plan" : "Enter an amount per recipient");

    setError(null);
    setPreview(null);
    setIdemKey(crypto.randomUUID());
    const res = await safeFetch("/api/giveaways/preview", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rawRecipientInput: recipientInput, amountPerRecipientNaira: effectiveAmount / 100 }),
    });
    const data = await res.json();
    if (!res.ok) return setError(friendlyError(res.status, data, "Couldn't build a preview"));
    setPreview(data);
  }

  async function handleConfirm() {
    if (!preview || !effectiveAmount || !idemKey) return;
    setLoading(true);
    setError(null);

    try {
      const res = await safeFetch("/api/giveaways", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": idemKey },
        body: JSON.stringify({
          type,
          network,
          serviceProductId: type === "DATA" ? selectedPlan?.id : undefined,
          amountPerRecipientNaira: effectiveAmount / 100,
          rawRecipientInput: recipientInput,
          transactionPin: pin || undefined,
        }),
      });
      const data = await res.json();
      if (res.status === 428) {
        setRequiresPin(true);
        setLoading(false);
        return;
      }
      if (!res.ok) {
        setError(friendlyError(res.status, data, "Couldn't create this Giveaway"));
        setLoading(false);
        return;
      }
      router.push(`/giveaway/${data.giveawayId}`);
    } catch {
      setError("Something went wrong. Check your connection and try again.");
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Giveaway" backHref="/dashboard" />

      {!preview ? (
        <>
          <div>
            <p className="font-display text-[20px] font-semibold leading-snug">
              Send data or airtime to everyone at once.
            </p>
            <p className="mt-1 text-[13px] text-ink-muted">
              Paste numbers separated by spaces, commas or new lines — or use a saved group.
            </p>
          </div>

          {groupName ? (
            <p className="text-[13px] text-accent">Loaded from &ldquo;{groupName}&rdquo;</p>
          ) : (
            <Link href="/groups" className="text-[13px] text-ink-muted underline">
              Use a saved group instead
            </Link>
          )}

          <div className="flex gap-2">
            {(["DATA", "AIRTIME"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setType(t)}
                className={clsx(
                  "tap-scale flex-1 rounded-pill border px-4 py-2.5 text-[13px] font-medium",
                  type === t ? "border-accent bg-accent-soft text-accent" : "border-border-strong text-ink-muted"
                )}
              >
                {t === "DATA" ? "Data" : "Airtime"}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-4 gap-2">
            {NETWORKS.map((n) => {
              const active = network === n;
              return (
                <button
                  key={n}
                  type="button"
                  onClick={() => setNetwork(n)}
                  aria-pressed={active}
                  className="tap-scale flex flex-col items-center gap-2"
                >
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
            <label className="text-[13px] text-ink-muted">Recipients</label>
            <textarea
              value={recipientInput}
              onChange={(e) => setRecipientInput(e.target.value)}
              placeholder={"08012345678, 08123456789\n09012345678"}
              rows={4}
              className="mt-2 w-full resize-none bg-transparent text-[15px] text-ink outline-none placeholder:text-ink-faint"
            />
          </GlassCard>

          {type === "DATA" ? (
            <div className="grid grid-cols-2 gap-3">
              {plans.map((plan) => (
                <button
                  key={plan.id}
                  onClick={() => setSelectedPlan(plan)}
                  className={clsx(
                    "tap-scale glass-card flex flex-col items-start px-4 py-3.5 text-left",
                    selectedPlan?.id === plan.id && "border-accent"
                  )}
                >
                  <span className="font-display text-[16px] font-semibold">{plan.capacity}</span>
                  <span className="mt-1 text-[13px] text-accent">{formatNaira(plan.priceKobo)} each</span>
                </button>
              ))}
            </div>
          ) : (
            <GlassCard>
              <label className="text-[13px] text-ink-muted">Amount per recipient (₦)</label>
              <input
                type="number"
                inputMode="numeric"
                value={amountPerRecipient}
                onChange={(e) => setAmountPerRecipient(e.target.value ? Number(e.target.value) : "")}
                placeholder="0"
                className="font-display mt-2 w-full bg-transparent text-[28px] font-semibold text-ink outline-none placeholder:text-ink-faint"
              />
            </GlassCard>
          )}

          {error && <p className="text-[13px] text-danger">{error}</p>}

          <Button fullWidth onClick={handlePreview}>
            Review Giveaway
          </Button>
        </>
      ) : (
        <>
          <GlassCard>
            <p className="font-display text-[18px] font-semibold">{preview.recipientsFound} recipients found</p>
            <div className="mt-3 flex flex-col gap-2 text-[14px] text-ink-muted">
              <div className="flex justify-between">
                <span>Valid</span>
                <span className="text-ink">{preview.validCount}</span>
              </div>
              {preview.duplicateCount > 0 && (
                <div className="flex justify-between">
                  <span>Duplicates removed</span>
                  <span className="text-ink">{preview.duplicateCount}</span>
                </div>
              )}
              {preview.invalidCount > 0 && (
                <div className="flex justify-between">
                  <span>Invalid numbers</span>
                  <span className="text-danger">{preview.invalidCount}</span>
                </div>
              )}
            </div>
          </GlassCard>

          <GlassCard>
            <div className="flex justify-between text-[14px]">
              <span className="text-ink-muted">
                {formatNaira(preview.totalAmountKobo / preview.validCount)} × {preview.validCount}
              </span>
              <span className="font-medium">{formatNaira(preview.totalAmountKobo)}</span>
            </div>
            <div className="mt-2 flex justify-between text-[14px]">
              <span className="text-ink-muted">Wallet balance</span>
              <span className="font-medium">{formatNaira(preview.walletBalanceKobo)}</span>
            </div>
          </GlassCard>

          {!preview.sufficientFunds && (
            <p className="text-[13px] text-danger">Insufficient wallet balance to cover this Giveaway.</p>
          )}

          {requiresPin && (
            <GlassCard>
              <label className="text-[13px] text-ink-muted">Enter your transaction PIN to confirm</label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                className="font-display mt-2 w-full bg-transparent text-[24px] tracking-[0.3em] text-ink outline-none"
                placeholder="••••"
              />
            </GlassCard>
          )}

          {error && <p className="text-[13px] text-danger">{error}</p>}

          <div className="flex gap-3">
            <Button variant="secondary" onClick={() => setPreview(null)}>
              Edit
            </Button>
            <Button fullWidth onClick={handleConfirm} disabled={loading || !preview.sufficientFunds || preview.validCount === 0}>
              {loading ? "Creating…" : "Confirm & send"}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

export default function GiveawayCreatePage() {
  return (
    <Suspense fallback={null}>
      <GiveawayCreateForm />
    </Suspense>
  );
}
