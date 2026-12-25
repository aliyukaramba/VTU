"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { clsx } from "clsx";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { formatNaira } from "@/lib/wallet/money";
import { safeFetch, friendlyError } from "@/lib/errors/client";
import { BuyAgain, type RenewalItem } from "@/components/ui/BuyAgain";

const PROVIDERS = [
  { code: "DSTV", label: "DStv" },
  { code: "GOTV", label: "GOtv" },
  { code: "STARTIMES", label: "Startimes" },
] as const;

interface Pkg {
  id: string;
  name: string;
  priceKobo: number;
}

interface VerifiedCard {
  customerName: string;
  currentBouquet: string | null;
  status: string | null;
}

export default function CablePurchasePage() {
  const router = useRouter();
  const [provider, setProvider] = useState<(typeof PROVIDERS)[number]["code"]>("DSTV");
  const [packages, setPackages] = useState<Pkg[]>([]);
  const [selected, setSelected] = useState<Pkg | null>(null);
  const [smartcard, setSmartcard] = useState("");
  const [verified, setVerified] = useState<VerifiedCard | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pin, setPin] = useState("");
  const [pinRequired, setPinRequired] = useState(false);
  // One key per distinct purchase: a retry after a dropped connection reuses it, so it can't buy twice.
  const attempt = useRef<{ sig: string; key: string } | null>(null);

  useEffect(() => {
    setSelected(null);
    setVerified(null);
    safeFetch(`/api/cable/packages?provider=${provider}`)
      .then((r) => r.json())
      .then((d) => setPackages(d.data ?? []))
      .catch(() => setPackages([]));
  }, [provider]);

  async function handleVerify() {
    if (!/^\d{8,12}$/.test(smartcard)) return setError("Enter a valid smartcard / IUC number");

    setVerifying(true);
    setError(null);
    try {
      const res = await safeFetch("/api/cable/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cableProvider: provider, smartcardNumber: smartcard }),
      });
      const data = await res.json();
      if (!res.ok) {
        setVerified(null);
        setError(friendlyError(res.status, data, "Couldn't verify this smartcard"));
      } else {
        setVerified(data as VerifiedCard);
      }
    } catch {
      setError("Something went wrong. Check your connection and try again.");
    }
    setVerifying(false);
  }

  async function handlePurchase() {
    if (!verified) return setError("Verify the smartcard first");
    if (!selected) return setError("Choose a package");
    if (phone.replace(/\D/g, "").length < 10) return setError("Enter a valid phone number");

    setLoading(true);
    setError(null);

    const sig = `${provider}|${smartcard}|${selected.id}|${phone}`;
    if (!attempt.current || attempt.current.sig !== sig) attempt.current = { sig, key: crypto.randomUUID() };

    try {
      const res = await safeFetch("/api/cable/purchase", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": attempt.current.key },
        body: JSON.stringify({
          cableProvider: provider,
          smartcardNumber: smartcard,
          serviceProductId: selected.id,
          phoneNumber: phone,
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

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Cable TV" backHref="/dashboard" />
      <BuyAgain
        kind="CABLE"
        onPick={(item: RenewalItem) => {
          const d = item.details as { cableProvider?: (typeof PROVIDERS)[number]["code"]; smartcardNumber?: string };
          if (!d.cableProvider || !d.smartcardNumber) return;
          setProvider(d.cableProvider);
          setSmartcard(d.smartcardNumber);
          setVerified(null);
        }}
      />

      <div className="flex gap-2 overflow-x-auto no-scrollbar">
        {PROVIDERS.map((p) => (
          <button
            key={p.code}
            onClick={() => setProvider(p.code)}
            className={clsx(
              "tap-scale shrink-0 rounded-pill px-4 py-2 text-[13px] font-semibold transition",
              provider === p.code ? "bg-accent text-white shadow-card" : "glass-card text-ink-muted"
            )}
          >
            {p.label}
          </button>
        ))}
      </div>

      <GlassCard>
        <label className="text-[13px] text-ink-muted">Smartcard / IUC number</label>
        <input
          type="text"
          inputMode="numeric"
          value={smartcard}
          onChange={(e) => {
            setSmartcard(e.target.value.replace(/\D/g, ""));
            setVerified(null);
            setError(null);
          }}
          placeholder="Smartcard number"
          className="mt-2 w-full bg-transparent text-[18px] text-ink outline-none placeholder:text-ink-faint"
        />
      </GlassCard>

      {!verified && (
        <Button fullWidth onClick={handleVerify} disabled={verifying}>
          {verifying ? "Checking…" : "Verify smartcard"}
        </Button>
      )}

      {verified && (
        <>
          <GlassCard>
            <p className="text-[13px] text-ink-muted">Smartcard belongs to</p>
            <p className="mt-1 text-[16px] font-semibold">{verified.customerName}</p>
            {verified.currentBouquet && <p className="mt-0.5 text-[13px] text-ink-muted">Current bouquet: {verified.currentBouquet}</p>}
            <p className="mt-2 text-[12px] text-ink-faint">Not your card? Change the number above and verify again.</p>
          </GlassCard>

          <div className="grid grid-cols-1 gap-3">
            {packages.map((pkg) => (
              <button
                key={pkg.id}
                onClick={() => setSelected(pkg)}
                className={clsx(
                  "tap-scale glass-card flex items-center justify-between gap-3 px-4 py-3.5 text-left",
                  selected?.id === pkg.id && "outline outline-2 outline-offset-2 outline-[#16bac6]"
                )}
              >
                <span className="text-[14px] font-medium">{pkg.name}</span>
                <span className="shrink-0 text-[14px] font-semibold text-accent">{formatNaira(pkg.priceKobo)}</span>
              </button>
            ))}
            {packages.length === 0 && (
              <p className="py-6 text-center text-[13px] text-ink-muted">No packages available for this provider right now.</p>
            )}
          </div>

          <GlassCard>
            <label className="text-[13px] text-ink-muted">Your phone number</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="0801 234 5678"
              className="mt-2 w-full bg-transparent text-[18px] text-ink outline-none placeholder:text-ink-faint"
            />
          </GlassCard>
        </>
      )}

      {pinRequired && (
        <GlassCard>
          <label className="text-[13px] text-ink-muted">Transaction PIN</label>
          <input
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

      {verified && (
        <Button fullWidth onClick={handlePurchase} disabled={loading}>
          {loading ? "Processing…" : selected ? `Pay ${formatNaira(selected.priceKobo)}` : "Continue"}
        </Button>
      )}
    </div>
  );
}
