"use client";

import { useState } from "react";
import { Megaphone } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { friendlyError, safeFetch } from "@/lib/errors/client";
import { ErrorText } from "./ui";

type Result = { recipients: number; devices: number };

export function AnnouncementForm() {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);

  async function send() {
    setError(null);
    setResult(null);
    if (!window.confirm("Send this announcement to every user? It can't be unsent.")) return;
    setLoading(true);
    const res = await safeFetch("/api/admin/announcements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, body }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) return setError(friendlyError(res.status, data, "We couldn't send the announcement"));
    setResult(data as Result);
    setTitle("");
    setBody("");
  }

  const inputClass = "w-full rounded-tile border border-border-strong bg-transparent px-3 py-2.5 text-[15px] outline-none focus:border-accent";

  return (
    <div className="flex flex-col gap-4">
      <label className="flex flex-col gap-1.5 text-[13px] text-ink-muted">
        Title
        <input className={inputClass} value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Scheduled maintenance tonight" />
      </label>
      <label className="flex flex-col gap-1.5 text-[13px] text-ink-muted">
        Message
        <textarea className={inputClass} rows={5} maxLength={500} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Tell users what's happening and when." />
      </label>
      <p className="text-[12px] text-ink-muted">Goes to every user as a push notification and in the notifications list.</p>
      {error && <ErrorText>{error}</ErrorText>}
      {result && (
        <p className="text-[13px] text-green-400">
          Sent to {result.recipients} users ({result.devices} devices).
        </p>
      )}
      <Button variant="primary" fullWidth disabled={loading || title.trim().length === 0 || body.trim().length === 0} onClick={send}>
        <Megaphone size={15} />
        {loading ? "Sending…" : "Send to all users"}
      </Button>
    </div>
  );
}
