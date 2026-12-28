"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { friendlyError, safeFetch } from "@/lib/errors/client";
import { ErrorText, TextField } from "./ui";

const QUICK_NOTES = ["False alarm", "Customer contacted", "Handled", "Duplicate event"];

type Verdict = "REAL_CASE" | "FALSE_ALARM";
const VERDICTS: { value: Verdict; label: string }[] = [
  { value: "REAL_CASE", label: "Real case" },
  { value: "FALSE_ALARM", label: "False alarm" },
];

export function ResolveRiskEventButton({ riskEventId }: { riskEventId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleResolve() {
    if (!verdict) {
      setError("Choose whether this was a real case or a false alarm.");
      return;
    }
    if (note.trim().length < 3) {
      setError("Add a short note saying how this was handled.");
      return;
    }
    setLoading(true);
    setError(null);
    const res = await safeFetch("/api/admin/risk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ riskEventId, resolution: note, verdict }),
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
      <div className="grid grid-cols-2 gap-2">
        {VERDICTS.map((v) => (
          <button
            key={v.value}
            type="button"
            aria-pressed={verdict === v.value}
            onClick={() => {
              setVerdict(v.value);
              setError(null);
            }}
            className={
              verdict === v.value
                ? "rounded-tile bg-accent px-3 py-2 text-[13px] font-semibold text-white"
                : "rounded-tile bg-surface-strong px-3 py-2 text-[13px] font-medium text-ink-muted hover:text-ink"
            }
          >
            {v.label}
          </button>
        ))}
      </div>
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
