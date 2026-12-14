"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { ErrorText, TextField } from "./ui";
import { safeFetch, friendlyError } from "@/lib/errors/client";

/** Approve or reject one live-access application. The note is shown to the business and kept in the audit log. */
export function ApiApplicationDecision({ applicationId }: { applicationId: string }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function decide(decision: "APPROVE" | "REJECT") {
    if (note.trim().length < 3) return setError("Add a short note for the business (at least 3 characters)");
    setLoading(true);
    setError(null);
    const res = await safeFetch(`/api/admin/api-applications/${applicationId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision, note }),
    });
    const data = await res.json().catch(() => ({}));
    setLoading(false);
    if (!res.ok) return setError(friendlyError(res.status, data, "Couldn't save this decision"));
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-3 rounded-tile bg-surface-strong/60 p-3">
      <TextField
        aria-label="Note for the business"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Note for the business (shown to them and kept in the audit log)"
      />
      {error && <ErrorText>{error}</ErrorText>}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="danger" className="!py-2.5 !text-[14px]" onClick={() => decide("REJECT")} disabled={loading}>
          Reject
        </Button>
        <Button className="!py-2.5 !text-[14px]" onClick={() => decide("APPROVE")} disabled={loading}>
          {loading ? "Saving…" : "Approve"}
        </Button>
      </div>
    </div>
  );
}
