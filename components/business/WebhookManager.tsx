"use client";

import { useCallback, useEffect, useState } from "react";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { safeFetch, friendlyError } from "@/lib/errors/client";

interface Hook {
  id: string;
  url: string;
  subscribedEvents: string[];
}

const EVENTS = ["transaction.success", "transaction.failed", "transaction.pending", "transaction.refunded"] as const;

export function WebhookManager({ businessId, clientId }: { businessId: string; clientId: string }) {
  const base = `/api/business/${businessId}/api-clients/${clientId}/webhooks`;
  const [hooks, setHooks] = useState<Hook[]>([]);
  const [url, setUrl] = useState("");
  const [events, setEvents] = useState<string[]>(["transaction.success", "transaction.failed"]);
  const [secret, setSecret] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    const res = await safeFetch(base);
    if (res.ok) setHooks((await res.json()).data);
  }, [base]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleCreate() {
    setLoading(true);
    setError(null);
    const res = await safeFetch(base, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url, events }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(friendlyError(res.status, data, "Couldn't add this webhook"));
      return;
    }
    setSecret(data.signingSecret);
    setUrl("");
    load();
  }

  async function handleRemove(webhookId: string) {
    setError(null);
    const res = await safeFetch(base, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ webhookId }),
    });
    if (!res.ok) setError(friendlyError(res.status, await res.json(), "We couldn't remove this webhook"));
    load();
  }

  return (
    <div className="mt-3 flex flex-col gap-2 border-t border-border pt-3">
      <p className="text-[12px] text-ink-muted">Webhooks</p>

      {secret && (
        <div className="rounded-2xl border border-accent p-3">
          <p className="text-[12px] text-accent">Copy this signing secret now — it won&apos;t be shown again</p>
          <p className="mt-1 break-all font-mono text-[12px]">{secret}</p>
          <button onClick={() => setSecret(null)} className="mt-2 text-[12px] text-ink-muted">
            Done
          </button>
        </div>
      )}

      {hooks.map((h) => (
        <div key={h.id} className="flex items-center justify-between text-[12px]">
          <span className="truncate text-ink-muted">{h.url}</span>
          <button onClick={() => handleRemove(h.id)} className="ml-2 text-danger">
            Remove
          </button>
        </div>
      ))}

      <input
        value={url}
        onChange={(e) => setUrl(e.target.value)}
        placeholder="https://example.com/webhooks"
        className="bg-transparent text-[13px] text-ink outline-none placeholder:text-ink-faint"
      />
      <div className="flex flex-wrap gap-x-3 gap-y-1">
        {EVENTS.map((ev) => (
          <label key={ev} className="flex items-center gap-1 text-[11px] text-ink-muted">
            <input
              type="checkbox"
              checked={events.includes(ev)}
              onChange={() => setEvents((p) => (p.includes(ev) ? p.filter((x) => x !== ev) : [...p, ev]))}
            />
            {ev.replace("transaction.", "")}
          </label>
        ))}
      </div>
      {error && <p className="text-[12px] text-danger">{error}</p>}
      <Button variant="secondary" onClick={handleCreate} disabled={loading || !url || events.length === 0}>
        {loading ? "Adding…" : "Add webhook"}
      </Button>
    </div>
  );
}
