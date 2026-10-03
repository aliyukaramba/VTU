"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { friendlyError, safeFetch } from "@/lib/errors/client";
import { ErrorText, TextField } from "./ui";

const QUICK_NOTES = ["False alarm", "Customer contacted", "Handled", "Duplicate event"];

export function ResolveRiskEventButton({ riskEventId }: { riskEventId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleResolve() {
    if (note.trim().length < 3) {
      setError("Add a short note saying how this was handled.");
      return;
    }
    setLoading(true);
    setError(null);
    const res = await safeFetch("/api/admin/risk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ riskEventId, resolution: note }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(friendlyError(res.status, data, "We couldn't resolve this event"));
      setLoading(false);
      return;
    }
    router.refresh();
  }

  if (!open) {
    return (
      <Button variant="secondary" fullWidth className="!py-2.5 !text-[14px]" onClick={() => setOpen(true)}>
        <Check size={16} />
        Resolve
      </Button>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-1.5">
        {QUICK_NOTES.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => {
              setNote(q);
              setError(null);
            }}
            className="rounded-pill bg-surface-strong px-3 py-1.5 text-[12px] font-medium text-ink-muted hover:text-ink"
          >
            {q}
          </button>
        ))}
      </div>
      <TextField
        aria-label="Resolution note"
        autoFocus
        value={note}
        maxLength={280}
        onChange={(e) => {
          setNote(e.target.value);
          setError(null);
        }}
        placeholder="How was this handled? (kept with the event)"
      />
      {error && <ErrorText>{error}</ErrorText>}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="primary" fullWidth className="!py-2.5 !text-[14px]" onClick={handleResolve} disabled={loading}>
          {loading ? "Resolving…" : "Mark resolved"}
        </Button>
        <Button
          variant="secondary"
          fullWidth
          className="!py-2.5 !text-[14px]"
          onClick={() => {
            setOpen(false);
            setNote("");
            setError(null);
          }}
          disabled={loading}
        >
          Cancel
        </Button>
      </div>
    </div>
  );
}
