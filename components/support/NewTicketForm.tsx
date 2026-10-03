"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { safeFetch, friendlyError } from "@/lib/errors/client";

export function NewTicketForm() {
  const router = useRouter();
  const [subject, setSubject] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit() {
    if (subject.trim().length < 3) return setError("Describe your issue in a few words");
    setLoading(true);
    setError(null);

    const res = await safeFetch("/api/support/tickets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subject }),
    });

    if (!res.ok) {
      const data = await res.json();
      setError(friendlyError(res.status, data, "Couldn't create a ticket right now"));
      setLoading(false);
      return;
    }

    setSubject("");
    setLoading(false);
    router.refresh();
  }

  return (
    <GlassCard className="flex flex-col gap-3">
      <label className="text-[13px] text-ink-muted">What do you need help with?</label>
      <input
        value={subject}
        onChange={(e) => setSubject(e.target.value)}
        placeholder="e.g. My data purchase didn't arrive"
        className="bg-transparent text-[15px] text-ink outline-none placeholder:text-ink-faint"
      />
      {error && <p className="text-[13px] text-danger">{error}</p>}
      <Button onClick={handleSubmit} disabled={loading}>
        {loading ? "Submitting…" : "Submit ticket"}
      </Button>
    </GlassCard>
  );
}
