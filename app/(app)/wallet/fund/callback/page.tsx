"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { formatNaira } from "@/lib/wallet/money";
import { safeFetch } from "@/lib/errors/client";

type Outcome = "checking" | "SUCCESS" | "FAILED" | "PENDING" | "ERROR";

const MAX_ATTEMPTS = 6;
const RETRY_MS = 3000;

function CallbackContent() {
  const params = useSearchParams();
  const reference = params.get("reference") ?? params.get("trxref") ?? params.get("tx_ref");
  // Set only for payments started from the mobile app; the fixed app deep link below is the only target.
  const fromApp = params.get("app") === "1";
  const [outcome, setOutcome] = useState<Outcome>("checking");
  const [amountKobo, setAmountKobo] = useState<number | null>(null);
  const started = useRef(false);

  // Mobile: hand control back to the app so its in-app browser sheet closes. The app keeps polling on its own.
  useEffect(() => {
    if (!fromApp || outcome === "checking") return;
    const qs = new URLSearchParams({ status: outcome });
    if (reference) qs.set("reference", reference);
    window.location.replace(`vtu://wallet/funded?${qs.toString()}`);
  }, [fromApp, outcome, reference]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    if (!reference) {
      setOutcome("ERROR");
      return;
    }

    let cancelled = false;

    async function check(attempt: number) {
      try {
        const res = await safeFetch(`/api/wallet/fund/verify?reference=${encodeURIComponent(reference as string)}`);
        const data = await res.json();
        if (cancelled) return;

        if (!res.ok) {
          // A dropped connection says nothing about the payment, so keep checking rather than alarm anyone.
          if (data.network && attempt < MAX_ATTEMPTS) {
            setTimeout(() => check(attempt + 1), RETRY_MS);
            return;
          }
          setOutcome("ERROR");
          return;
        }
        if (typeof data.amountKobo === "number") setAmountKobo(data.amountKobo);

        if (data.status === "SUCCESS" || data.status === "FAILED") {
          setOutcome(data.status);
          return;
        }
        // Still pending at the gateway — poll a few times, then tell the user we'll credit it.
        if (attempt < MAX_ATTEMPTS) {
          setTimeout(() => check(attempt + 1), RETRY_MS);
        } else {
          setOutcome("PENDING");
        }
      } catch {
        if (!cancelled) setOutcome("ERROR");
      }
    }

    check(1);
    return () => {
      cancelled = true;
    };
  }, [reference]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Wallet funding" backHref="/wallet" />

      <GlassCard className="flex flex-col items-center gap-3 py-10 text-center">
        {outcome === "checking" && (
          <>
            <Loader2 size={40} className="animate-spin text-accent" />
            <p className="font-display text-[18px] font-semibold">Confirming your payment…</p>
            <p className="text-[13px] text-ink-muted">Please don&apos;t close this page.</p>
          </>
        )}

        {outcome === "SUCCESS" && (
          <>
            <CheckCircle2 size={44} className="text-green-400" />
            <p className="font-display text-[18px] font-semibold">Payment successful</p>
            <p className="text-[14px] text-ink-muted">
              {amountKobo !== null ? `${formatNaira(amountKobo)} has been added to your wallet.` : "Your wallet has been funded."}
            </p>
          </>
        )}

        {outcome === "FAILED" && (
          <>
            <XCircle size={44} className="text-danger" />
            <p className="font-display text-[18px] font-semibold">Payment wasn&apos;t completed</p>
            <p className="text-[14px] text-ink-muted">You haven&apos;t been charged. You can try again.</p>
          </>
        )}

        {outcome === "PENDING" && (
          <>
            <Loader2 size={44} className="text-accent" />
            <p className="font-display text-[18px] font-semibold">Still processing</p>
            <p className="text-[14px] text-ink-muted">
              Your bank hasn&apos;t confirmed yet. Your wallet will be credited automatically as soon as it does.
            </p>
          </>
        )}

        {outcome === "ERROR" && (
          <>
            <XCircle size={44} className="text-danger" />
            <p className="font-display text-[18px] font-semibold">We couldn&apos;t check this payment</p>
            <p className="text-[14px] text-ink-muted">
              If you were charged, your wallet will be credited automatically. Check your wallet in a few minutes.
            </p>
          </>
        )}
      </GlassCard>

      {outcome !== "checking" && (
        <div className="flex flex-col gap-3">
          <Link href="/wallet" className="tap-scale rounded-pill bg-accent px-5 py-3.5 text-center text-[15px] font-semibold text-white">
            Go to wallet
          </Link>
          {outcome === "FAILED" && (
            <Link href="/wallet/fund" className="tap-scale rounded-pill border border-border-strong px-5 py-3.5 text-center text-[15px] text-ink">
              Try again
            </Link>
          )}
        </div>
      )}
    </div>
  );
}

export default function FundCallbackPage() {
  return (
    <Suspense fallback={null}>
      <CallbackContent />
    </Suspense>
  );
}
