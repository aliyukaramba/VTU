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

const NETWORK_LABEL: Record<"MTN" | "GLO" | "AIRTEL" | "9MOBILE", string> = { MTN: "MTN", GLO: "Glo", AIRTEL: "Airtel", "9MOBILE": "9mobile" };

interface Preview {
  sendableCount: number;
  skipped: { raw: string; reason: string }[];
  duplicateCount: number;
  networkCounts: Record<keyof typeof NETWORK_LABEL, number>;
  totalAmountKobo: number;
  walletBalanceKobo: number;
  sufficientFunds: boolean;
}

interface PlanRow {
  id: string;
  network: keyof typeof NETWORK_LABEL;
  capacity: string;
  priceKobo: number;
}

/** One entry per data size. The cheapest price is shown; each network gets its own plan at send time. */
interface DataSize {
  capacity: string;
  fromPriceKobo: number;
  networks: string[];
}

function GiveawayCreateForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const groupId = searchParams.get("groupId");
  const [groupName, setGroupName] = useState<string | null>(null);
  const [type, setType] = useState<"DATA" | "AIRTIME">("DATA");
  const [recipientInput, setRecipientInput] = useState("");
  const [amountPerRecipient, setAmountPerRecipient] = useState<number | "">("");
  const [sizes, setSizes] = useState<DataSize[]>([]);
  const [selectedSize, setSelectedSize] = useState<string | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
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
    safeFetch("/api/data/plans")
      .then((r) => r.json())
      .then((d) => {
        const rows: PlanRow[] = d.data ?? [];
        const bySize = new Map<string, DataSize>();
        for (const row of rows) {
          const existing = bySize.get(row.capacity);
          if (!existing) {
            bySize.set(row.capacity, { capacity: row.capacity, fromPriceKobo: row.priceKobo, networks: [row.network] });
          } else {
            existing.fromPriceKobo = Math.min(existing.fromPriceKobo, row.priceKobo);
            if (!existing.networks.includes(row.network)) existing.networks.push(row.network);
          }
        }
        setSizes([...bySize.values()]);
      })
      .catch(() => setSizes([]));
  }, [type]);

  // The server takes the size only; it picks each recipient's plan from their network.
  const canReview = type === "DATA" ? Boolean(selectedSize) : Boolean(amountPerRecipient);

  // Build the request body the same way for preview and create.
  function requestBody(extra: Record<string, unknown> = {}) {
    if (type === "DATA") {
      return { type, dataSize: selectedSize, rawRecipientInput: recipientInput, ...extra };
    }
    return { type, amountPerRecipientNaira: Number(amountPerRecipient), rawRecipientInput: recipientInput, ...extra };
  }

  async function handlePreview() {
    if (!recipientInput.trim()) return setError("Paste at least one recipient number");
    if (!canReview) return setError(type === "DATA" ? "Choose a data size" : "Enter an amount per recipient");

    setError(null);
    setPreview(null);
    const res = await safeFetch("/api/giveaways/preview", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(requestBody()),
    });
    const data = await res.json();
    if (!res.ok) return setError(friendlyError(res.status, data, "Couldn't build a preview"));
    setPreview(data);
  }

  async function handleConfirm() {
    if (!preview || !canReview) return;
    setLoading(true);
    setError(null);

    try {
      const res = await safeFetch("/api/giveaways", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody({ transactionPin: pin || undefined })),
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

          <p className="text-[13px] text-ink-muted">
            {type === "DATA"
              ? "Each number gets the plan for its own network. Numbers whose network doesn't sell this size are skipped and listed on the next screen."
              : "Each number is detected to its network automatically."}
          </p>

          {type === "DATA" ? (
            <div className="grid grid-cols-2 gap-3">
              {sizes.map((size) => (
                <button
                  key={size.capacity}
                  onClick={() => setSelectedSize(size.capacity)}
                  className={clsx(
                    "tap-scale glass-card flex flex-col items-start px-4 py-3.5 text-left",
                    selectedSize === size.capacity && "border-accent"
                  )}
                >
                  <span className="font-display text-[16px] font-semibold">{size.capacity}</span>
                  <span className="mt-1 text-[13px] text-accent">from {formatNaira(size.fromPriceKobo)} each</span>
                  <span className="mt-1 text-[11px] text-ink-faint">{size.networks.map((n) => NETWORK_LABEL[n as keyof typeof NETWORK_LABEL]).join(", ")}</span>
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
            <p className="font-display text-[18px] font-semibold">{preview.sendableCount} recipients will receive</p>
            <div className="mt-3 flex flex-col gap-2 text-[14px] text-ink-muted">
              {(Object.keys(NETWORK_LABEL) as (keyof typeof NETWORK_LABEL)[])
                .filter((n) => preview.networkCounts[n] > 0)
                .map((n) => (
                  <div key={n} className="flex justify-between">
                    <span>{NETWORK_LABEL[n]}</span>
                    <span className="text-ink">{preview.networkCounts[n]}</span>
                  </div>
                ))}
              {preview.duplicateCount > 0 && (
                <div className="flex justify-between">
                  <span>Duplicates removed</span>
                  <span className="text-ink">{preview.duplicateCount}</span>
                </div>
              )}
            </div>
          </GlassCard>

          {preview.skipped.length > 0 && (
            <GlassCard>
              <p className="text-[14px] font-medium text-danger">{preview.skipped.length} skipped</p>
              <ul className="mt-2 flex flex-col gap-1.5 text-[13px] text-ink-muted">
                {preview.skipped.map((s, i) => (
                  <li key={`${s.raw}-${i}`} className="flex justify-between gap-3">
                    <span className="text-ink">{s.raw}</span>
                    <span className="text-right">{s.reason}</span>
                  </li>
                ))}
              </ul>
            </GlassCard>
          )}

          <GlassCard>
            <div className="flex justify-between text-[14px]">
              <span className="text-ink-muted">Total</span>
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
            <Button fullWidth onClick={handleConfirm} disabled={loading || !preview.sufficientFunds || preview.sendableCount === 0}>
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
