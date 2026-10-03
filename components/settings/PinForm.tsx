"use client";

import { useState } from "react";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { safeFetch, friendlyError } from "@/lib/errors/client";

export function PinForm({ hasPinSet }: { hasPinSet: boolean }) {
  const [currentPin, setCurrentPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "error" | "success"; text: string } | null>(null);

  async function handleSubmit() {
    setLoading(true);
    setMessage(null);

    const res = await safeFetch("/api/settings/pin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPin: hasPinSet ? currentPin : undefined, newPin }),
    });
    const data = await res.json();

    if (!res.ok) {
      setMessage({ type: "error", text: friendlyError(res.status, data, "Couldn't update your PIN") });
      setLoading(false);
      return;
    }

    setMessage({ type: "success", text: hasPinSet ? "PIN updated." : "PIN set." });
    setCurrentPin("");
    setNewPin("");
    setLoading(false);
  }

  return (
    <GlassCard className="flex flex-col gap-4">
      <p className="text-[13px] text-ink-muted">
        {hasPinSet
          ? "Your transaction PIN is required to confirm large Giveaways."
          : "Set a PIN to protect large Giveaways and other sensitive actions."}
      </p>

      {hasPinSet && (
        <div>
          <label className="text-[13px] text-ink-muted">Current PIN</label>
          <input
            type="password"
            inputMode="numeric"
            maxLength={6}
            value={currentPin}
            onChange={(e) => setCurrentPin(e.target.value)}
            className="mt-1 w-full bg-transparent text-[18px] tracking-[0.3em] text-ink outline-none"
          />
        </div>
      )}

      <div className={hasPinSet ? "border-t border-border pt-4" : ""}>
        <label className="text-[13px] text-ink-muted">{hasPinSet ? "New PIN" : "Choose a 4–6 digit PIN"}</label>
        <input
          type="password"
          inputMode="numeric"
          maxLength={6}
          value={newPin}
          onChange={(e) => setNewPin(e.target.value)}
          className="mt-1 w-full bg-transparent text-[18px] tracking-[0.3em] text-ink outline-none"
        />
      </div>

      {message && <p className={`text-[13px] ${message.type === "error" ? "text-danger" : "text-emerald"}`}>{message.text}</p>}

      <Button onClick={handleSubmit} disabled={loading || newPin.length < 4}>
        {loading ? "Saving…" : hasPinSet ? "Update PIN" : "Set PIN"}
      </Button>
    </GlassCard>
  );
}
