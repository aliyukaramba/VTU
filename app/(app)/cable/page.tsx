"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { clsx } from "clsx";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { formatNaira } from "@/lib/wallet/money";

const PROVIDERS = ["DSTV", "GOTV", "STARTIMES"] as const;

interface Package {
  id: string;
  name: string;
  priceKobo: number;
}

export default function CablePurchasePage() {
  const router = useRouter();
  const [cableProvider, setCableProvider] = useState<(typeof PROVIDERS)[number]>("DSTV");
  const [packages, setPackages] = useState<Package[]>([]);
  const [selected, setSelected] = useState<Package | null>(null);
  const [smartcard, setSmartcard] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [verifiedName, setVerifiedName] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [verifyUnsupported, setVerifyUnsupported] = useState(false);

  useEffect(() => {
    setVerifiedName(null);
    setVerifyError(null);
    setVerifyUnsupported(false);
  }, [smartcard, cableProvider]);

  async function handleVerify() {
    if (smartcard.length < 8) return;
    setVerifying(true);
    setVerifyError(null);
    const res = await fetch("/api/cable/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cableProvider, smartcardNumber: smartcard }),
    });
    const data = await res.json();
    setVerifying(false);
    if (!res.ok) {
      if (data.unsupported) setVerifyUnsupported(true);
      else setVerifyError(data.error ?? "Couldn't verify this smartcard");
      return;
    }
    setVerifiedName(data.customerName);
  }

  useEffect(() => {
    setSelected(null);
    fetch(`/api/cable/packages?cableProvider=${cableProvider}`)
      .then((r) => r.json())
      .then((d) => setPackages(d.data ?? []))
      .catch(() => setPackages([]));
  }, [cableProvider]);

  async function handlePurchase() {
    if (!selected) return setError("Choose a package");
    if (smartcard.length < 8) return setError("Enter a valid smartcard/IUC number");
    if (!verifiedName && !verifyUnsupported) return setError("Verify the smartcard number first");

    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/cable/purchase", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cableProvider, smartcardNumber: smartcard, serviceProductId: selected.id, verifiedCustomerName: verifiedName ?? undefined }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Couldn't complete this purchase");
        setLoading(false);
        return;
      }
      router.push(`/activity/${data.transactionId}`);
    } catch {
      setError("Something went wrong. Check your connection and try again.");
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Cable TV" backHref="/dashboard" />

      <div className="flex gap-2">
        {PROVIDERS.map((p) => (
          <button
            key={p}
            onClick={() => setCableProvider(p)}
            className={clsx(
              "tap-scale flex-1 rounded-pill border px-3 py-2.5 text-[13px] font-medium",
              cableProvider === p ? "border-gold bg-gold-soft text-gold" : "border-border-strong text-ink-muted"
            )}
          >
            {p}
          </button>
        ))}
      </div>

      <GlassCard>
        <label className="text-[13px] text-ink-muted">Smartcard / IUC number</label>
        <div className="mt-2 flex items-center gap-2">
          <input
            value={smartcard}
            onChange={(e) => setSmartcard(e.target.value)}
            inputMode="numeric"
            placeholder="e.g. 1234567890"
            className="w-full bg-transparent text-[18px] text-ink outline-none placeholder:text-ink-faint"
          />
          {!verifiedName && !verifyUnsupported && (
            <button
              onClick={handleVerify}
              disabled={verifying || smartcard.length < 8}
              className="tap-scale shrink-0 rounded-pill border border-border-strong px-3 py-1.5 text-[12px] text-ink-muted disabled:opacity-40"
            >
              {verifying ? "Checking…" : "Verify"}
            </button>
          )}
        </div>
        {verifiedName && <p className="mt-2 text-[13px] text-emerald">✓ {verifiedName}</p>}
        {verifyError && <p className="mt-2 text-[13px] text-danger">{verifyError}</p>}
        {verifyUnsupported && (
          <p className="mt-2 text-[12px] text-ink-faint">
            Name verification isn&apos;t available for this provider — double-check the smartcard number carefully.
          </p>
        )}
      </GlassCard>

      <div className="flex flex-col gap-2">
        {packages.map((pkg) => (
          <button
            key={pkg.id}
            onClick={() => setSelected(pkg)}
            className={clsx(
              "tap-scale glass-card flex items-center justify-between px-4 py-3.5 text-left",
              selected?.id === pkg.id && "border-gold"
            )}
          >
            <span className="text-[14px] font-medium">{pkg.name}</span>
            <span className="text-[14px] font-medium text-gold">{formatNaira(pkg.priceKobo)}</span>
          </button>
        ))}
        {packages.length === 0 && (
          <p className="py-6 text-center text-[13px] text-ink-muted">No packages available for {cableProvider} right now.</p>
        )}
      </div>

      {error && <p className="text-[13px] text-danger">{error}</p>}

      <Button fullWidth onClick={handlePurchase} disabled={loading || (!verifiedName && !verifyUnsupported)}>
        {loading ? "Processing…" : selected ? `Pay ${formatNaira(selected.priceKobo)}` : "Continue"}
      </Button>
    </div>
  );
}
