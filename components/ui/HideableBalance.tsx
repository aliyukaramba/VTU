"use client";

import { useEffect, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { formatNaira } from "@/lib/wallet/money";

const KEY = "vtu.prefs.hideBalance";

/**
 * Wallet balance with an eye toggle that masks it. The choice is saved in this browser only.
 * Starts shown, then applies the saved choice after mount, so server and client render the same markup.
 */
export function HideableBalance({ kobo, className }: { kobo: number; className?: string }) {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    try {
      setHidden(window.localStorage.getItem(KEY) === "1");
    } catch {
      // Storage can be blocked (private mode). The balance then stays shown.
    }
  }, []);

  function toggle() {
    const next = !hidden;
    setHidden(next);
    try {
      window.localStorage.setItem(KEY, next ? "1" : "0");
    } catch {
      // The choice still applies for this visit.
    }
  }

  return (
    <div className="flex items-center gap-2">
      <p className={className}>{hidden ? "₦ ••••••" : formatNaira(kobo)}</p>
      <button
        type="button"
        onClick={toggle}
        aria-label={hidden ? "Show balance" : "Hide balance"}
        className="tap-scale flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-current opacity-70 hover:opacity-100"
      >
        {hidden ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  );
}
