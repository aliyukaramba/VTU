"use client";

import { useEffect, useState } from "react";
import { CalendarClock, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { friendlyError, safeFetch } from "@/lib/errors/client";
import { ErrorText } from "./ui";

type Scheduled = {
  id: string;
  title: string;
  body: string;
  sendAt: string;
  enabled: boolean;
  lastSentOn: string | null;
};

const inputClass = "w-full rounded-tile border border-border-strong bg-transparent px-3 py-2.5 text-[15px] outline-none focus:border-accent";

/** Daily announcements at a set time (Lagos time). Sent by the 5-minute cron. */
export function ScheduledNotificationsForm() {
  const [items, setItems] = useState<Scheduled[]>([]);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [sendAt, setSendAt] = useState("08:00");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const res = await safeFetch("/api/admin/scheduled-notifications");
    const data = await res.json().catch(() => ({}));
    setLoading(false);
    if (res.ok) setItems(data.items as Scheduled[]);
    else setError(friendlyError(res.status, data, "We couldn't load scheduled announcements"));
  }

  useEffect(() => {
    load();
  }, []);

  async function create() {
    setError(null);
    setSaving(true);
    const res = await safeFetch("/api/admin/scheduled-notifications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, body, sendAt }),
    });
    const data = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) return setError(friendlyError(res.status, data, "We couldn't save this schedule"));
    setTitle("");
    setBody("");
    await load();
  }

  async function toggle(item: Scheduled) {
    setError(null);
    const res = await safeFetch(`/api/admin/scheduled-notifications/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled: !item.enabled }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return setError(friendlyError(res.status, data, "We couldn't update this schedule"));
    await load();
  }

  async function remove(item: Scheduled) {
    if (!window.confirm(`Delete the daily announcement "${item.title}"?`)) return;
    setError(null);
    const res = await safeFetch(`/api/admin/scheduled-notifications/${item.id}`, { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return setError(friendlyError(res.status, data, "We couldn't delete this schedule"));
    await load();
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4">
        <div>
          <p className="text-[15px] font-semibold">Daily announcements</p>
          <p className="text-[12px] text-ink-muted">Sent to every user at the time you choose each day (Lagos time).</p>
        </div>
        <label className="flex flex-col gap-1.5 text-[13px] text-ink-muted">
          Title
          <input className={inputClass} value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Good morning from SC Data" />
        </label>
        <label className="flex flex-col gap-1.5 text-[13px] text-ink-muted">
          Message
          <textarea className={inputClass} rows={3} maxLength={500} value={body} onChange={(e) => setBody(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1.5 text-[13px] text-ink-muted">
          Time each day
          <input className={inputClass} type="time" value={sendAt} onChange={(e) => setSendAt(e.target.value)} />
        </label>
        {error && <ErrorText>{error}</ErrorText>}
        <Button variant="primary" fullWidth disabled={saving || title.trim().length === 0 || body.trim().length === 0 || !sendAt} onClick={create}>
          <CalendarClock size={15} />
          {saving ? "Saving…" : "Schedule daily"}
        </Button>
      </div>

      <div className="flex flex-col gap-3">
        {loading ? (
          <p className="text-[13px] text-ink-muted">Loading…</p>
        ) : items.length === 0 ? (
          <p className="text-[13px] text-ink-muted">No daily announcements yet.</p>
        ) : (
          items.map((item) => (
            <div key={item.id} className="flex items-start justify-between gap-3 rounded-tile border border-border-strong p-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-semibold">{item.title}</p>
                <p className="text-[12px] text-ink-muted">
                  Every day at {item.sendAt} · {item.enabled ? "On" : "Off"}
                  {item.lastSentOn ? ` · last sent ${item.lastSentOn}` : ""}
                </p>
              </div>
              <div className="flex shrink-0 gap-2">
                <Button variant="secondary" onClick={() => toggle(item)}>
                  {item.enabled ? "Turn off" : "Turn on"}
                </Button>
                <Button variant="secondary" onClick={() => remove(item)} aria-label="Delete">
                  <Trash2 size={15} />
                </Button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
