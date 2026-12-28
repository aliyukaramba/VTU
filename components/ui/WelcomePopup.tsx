"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Gift, PartyPopper } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { safeFetch, friendlyError } from "@/lib/errors/client";

type Welcome = {
  id: string;
  popup: { title: string; message: string; bonus: { amountSc: number; canClaim: boolean } | null } | null;
};

/** A random ID kept in this browser. Used only to notice several accounts on one device. */
function webDeviceId(): string {
  try {
    const existing = window.localStorage.getItem("device-id");
    if (existing) return existing;
    const id = crypto.randomUUID().replace(/-/g, "");
    window.localStorage.setItem("device-id", id);
    return id;
  } catch {
    return "";
  }
}

/** Per-browser memory that this account has finished with the welcome popup. */
function seenKey(id: string) {
  return `welcome-seen:${id}`;
}

function hasSeen(id: string): boolean {
  try {
    return window.localStorage.getItem(seenKey(id)) === "1";
  } catch {
    return false;
  }
}

function markSeen(id: string) {
  try {
    window.localStorage.setItem(seenKey(id), "1");
  } catch {
    // Nothing else depends on it.
  }
}

/**
 * Shows the admin's welcome message once, in the middle of the screen, to new accounts.
 * With the bonus on, it has a Claim button and then a congratulations screen with the amount.
 * "Maybe later" leaves the popup to come back until the bonus is claimed.
 */
export function WelcomePopup() {
  const [welcome, setWelcome] = useState<Welcome | null>(null);
  const [claimedSc, setClaimedSc] = useState<number | null>(null);
  const [claiming, setClaiming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/welcome", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: Welcome | null) => {
        if (alive && data?.popup && !hasSeen(data.id)) setWelcome(data);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  if (!welcome?.popup) return null;
  const { id } = welcome;
  const popup = welcome.popup;

  function finish() {
    markSeen(id);
    setWelcome(null);
  }

  async function claim() {
    setClaiming(true);
    setError(null);
    try {
      const deviceId = webDeviceId();
      const res = await safeFetch("/api/welcome/claim", {
        method: "POST",
        headers: deviceId ? { "X-Device-Id": deviceId } : {},
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(friendlyError(res.status, data, "We couldn't add your bonus just now. Try again."));
        return;
      }
      setClaimedSc(data.amountSc);
    } finally {
      setClaiming(false);
    }
  }

  const fmt = (n: number) => n.toLocaleString("en-NG");

  // Congratulations screen, after a successful claim.
  if (claimedSc !== null) {
    return (
      <Backdrop labelId="welcome-title">
        <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-full bg-emerald-soft text-emerald">
          <PartyPopper className="h-7 w-7" aria-hidden />
        </div>
        <h2 id="welcome-title" className="font-display text-[22px] font-bold tracking-tight">Congratulations!</h2>
        <p className="mt-2 text-[14px] text-ink-muted">
          <span className="font-semibold text-emerald">{fmt(claimedSc)} SC</span> has been added to your SC wallet.
        </p>
        <div className="mt-6">
          <Button onClick={finish} fullWidth>Done</Button>
        </div>
      </Backdrop>
    );
  }

  const bonus = popup.bonus;

  return (
    <Backdrop labelId="welcome-title">
      <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-full bg-accent-soft text-accent">
        <Gift className="h-7 w-7" aria-hidden />
      </div>
      <h2 id="welcome-title" className="font-display text-[20px] font-bold tracking-tight">{popup.title}</h2>
      <p className="mt-2 text-[14px] text-ink-muted">{popup.message}</p>
      {bonus && (
        <p className="mt-4 rounded-pill bg-emerald-soft px-4 py-2 text-[14px] font-semibold text-emerald">
          Welcome bonus: {fmt(bonus.amountSc)} SC
        </p>
      )}
      {error && <p role="alert" className="mt-3 text-[13px] text-danger">{error}</p>}
      <div className="mt-6 flex flex-col gap-2">
        {bonus ? (
          <>
            {bonus.canClaim ? (
              <Button onClick={claim} disabled={claiming} fullWidth>
                {claiming ? "Adding…" : `Claim ${fmt(bonus.amountSc)} SC`}
              </Button>
            ) : (
              <>
                <p className="text-[13px] text-ink-muted">Verify your email address to claim your bonus.</p>
                <Link href="/profile" className="tap-scale inline-flex w-full items-center justify-center rounded-pill bg-accent px-5 py-3 text-[15px] font-semibold text-white">Verify email</Link>
              </>
            )}
            <button type="button" onClick={() => setWelcome(null)} className="py-2 text-[13px] font-medium text-ink-muted hover:text-ink">
              Maybe later
            </button>
          </>
        ) : (
          <Button onClick={finish} fullWidth>Get started</Button>
        )}
      </div>
    </Backdrop>
  );
}

function Backdrop({ children, labelId }: { children: React.ReactNode; labelId: string }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-5" role="dialog" aria-modal="true" aria-labelledby={labelId}>
      <div className="w-full max-w-[360px] rounded-card bg-surface p-6 text-center shadow-xl">{children}</div>
    </div>
  );
}
