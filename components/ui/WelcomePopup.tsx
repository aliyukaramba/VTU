"use client";

import { useEffect, useState } from "react";
import { Gift } from "lucide-react";
import { Button } from "@/components/ui/Button";

type Welcome = {
  id: string;
  popup: { title: string; message: string; bonusSc: number } | null;
};

/** Per-browser memory that this account has already seen the welcome popup. */
function seenKey(id: string) {
  return `welcome-seen:${id}`;
}

function hasSeen(id: string): boolean {
  try {
    return window.localStorage.getItem(seenKey(id)) === "1";
  } catch {
    return false; // storage blocked: the popup may show again, which is harmless
  }
}

function markSeen(id: string) {
  try {
    window.localStorage.setItem(seenKey(id), "1");
  } catch {
    // Nothing else depends on it.
  }
}

/** Shows the admin's welcome message once, in the middle of the screen, to new accounts. */
export function WelcomePopup() {
  const [welcome, setWelcome] = useState<Welcome | null>(null);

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
  const { popup } = welcome;

  function close() {
    markSeen(welcome!.id);
    setWelcome(null);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-5" role="dialog" aria-modal="true" aria-labelledby="welcome-title">
      <div className="w-full max-w-[360px] rounded-card bg-surface p-6 text-center shadow-xl">
        <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-full bg-accent-soft text-accent">
          <Gift className="h-7 w-7" aria-hidden />
        </div>
        <h2 id="welcome-title" className="font-display text-[20px] font-bold tracking-tight">{popup.title}</h2>
        <p className="mt-2 text-[14px] text-ink-muted">{popup.message}</p>
        {popup.bonusSc > 0 && (
          <p className="mt-4 rounded-pill bg-emerald-soft px-4 py-2 text-[14px] font-semibold text-emerald">
            Welcome bonus: {popup.bonusSc.toLocaleString("en-NG")} SC
          </p>
        )}
        <div className="mt-6">
          <Button onClick={close} fullWidth>Get started</Button>
        </div>
      </div>
    </div>
  );
}
