"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { friendlyError, safeFetch } from "@/lib/errors/client";
import { PROMO_SCREENS } from "@/lib/promotions/schema";
import { ErrorText } from "./ui";

type Promo = {
  id: string;
  title: string;
  body: string;
  imageUrl: string | null;
  actionType: "SCREEN" | "URL";
  actionTarget: string;
  sortOrder: number;
  enabled: boolean;
  startsAt: string | null;
  endsAt: string | null;
  views: number;
  clicks: number;
};

// The form edits the image and times as text. Empty means no image or no limit; the server stores those as null.
type Draft = Omit<Promo, "id" | "imageUrl" | "startsAt" | "endsAt" | "views" | "clicks"> & { imageUrl: string; startsAt: string; endsAt: string };

const EMPTY: Draft = { title: "", body: "", imageUrl: "", actionType: "SCREEN", actionTarget: "/data", sortOrder: 0, enabled: true, startsAt: "", endsAt: "" };

/** ISO time to the value a datetime-local input shows, in the admin's own time zone. */
function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** A datetime-local value to ISO, or null when empty. */
function toIso(local: string): string | null {
  return local ? new Date(local).toISOString() : null;
}

function describeTime(iso: string) {
  return new Date(iso).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" });
}
const input = "w-full rounded-tile border border-border-strong bg-surface-strong/60 px-3 py-2 text-[14px] text-ink outline-none focus:border-[#16bac6]";

export function PromotionsManager() {
  const [promos, setPromos] = useState<Promo[]>([]);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const res = await safeFetch("/api/admin/promotions");
    const data = await res.json();
    if (res.ok) setPromos(data.data ?? []);
  }

  useEffect(() => {
    load();
  }, []);

  function edit(p: Promo) {
    setEditingId(p.id);
    setError(null);
    const draftFields: Draft = {
      title: p.title,
      body: p.body,
      imageUrl: p.imageUrl ?? "",
      actionType: p.actionType,
      actionTarget: p.actionTarget,
      sortOrder: p.sortOrder,
      enabled: p.enabled,
      startsAt: toLocalInput(p.startsAt),
      endsAt: toLocalInput(p.endsAt),
    };
    setDraft(draftFields);
  }

  function reset() {
    setEditingId(null);
    setDraft(EMPTY);
  }

  async function save() {
    setError(null);
    setLoading(true);
    const res = await safeFetch(editingId ? `/api/admin/promotions/${editingId}` : "/api/admin/promotions", {
      method: editingId ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...draft, startsAt: toIso(draft.startsAt), endsAt: toIso(draft.endsAt) }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) return setError(friendlyError(res.status, data, "We couldn't save this promotion"));
    reset();
    load();
  }

  async function toggle(p: Promo) {
    setError(null);
    const { id, views, clicks, ...rest } = p;
    const res = await safeFetch(`/api/admin/promotions/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...rest, enabled: !p.enabled }),
    });
    const data = await res.json();
    if (!res.ok) return setError(friendlyError(res.status, data, "We couldn't update this promotion"));
    load();
  }

  async function remove(p: Promo) {
    if (!window.confirm(`Delete "${p.title}"? The app stops showing it straight away.`)) return;
    setError(null);
    const res = await safeFetch(`/api/admin/promotions/${p.id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) return setError(friendlyError(res.status, data, "We couldn't delete this promotion"));
    if (editingId === p.id) reset();
    load();
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <p className="text-[15px] font-semibold">{editingId ? "Edit promotion" : "New promotion"}</p>
        <input className={input} placeholder="Title (up to 60 characters)" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
        <input className={input} placeholder="Short text (optional, up to 140 characters)" value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} />
        <input className={input} placeholder="Image link (optional, https://…)" value={draft.imageUrl} onChange={(e) => setDraft({ ...draft, imageUrl: e.target.value })} />
        <div className="grid grid-cols-2 gap-3">
          <select
            className={input}
            value={draft.actionType}
            onChange={(e) => {
              const actionType = e.target.value as Draft["actionType"];
              setDraft({ ...draft, actionType, actionTarget: actionType === "SCREEN" ? PROMO_SCREENS[0] : "" });
            }}
          >
            <option value="SCREEN">Opens an app screen</option>
            <option value="URL">Opens a web link</option>
          </select>
          {draft.actionType === "SCREEN" ? (
            <select className={input} value={draft.actionTarget} onChange={(e) => setDraft({ ...draft, actionTarget: e.target.value })}>
              {PROMO_SCREENS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          ) : (
            <input className={input} placeholder="https://…" value={draft.actionTarget} onChange={(e) => setDraft({ ...draft, actionTarget: e.target.value })} />
          )}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <input
            className={input}
            type="number"
            min={0}
            max={999}
            placeholder="Order (0 shows first)"
            value={draft.sortOrder}
            onChange={(e) => setDraft({ ...draft, sortOrder: Number(e.target.value) || 0 })}
          />
          <label className="flex items-center gap-2 text-[14px]">
            <input type="checkbox" checked={draft.enabled} onChange={(e) => setDraft({ ...draft, enabled: e.target.checked })} />
            Show in the app
          </label>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 text-[12px] text-ink-muted">
            Starts (optional)
            <input type="datetime-local" className={input} value={draft.startsAt} onChange={(e) => setDraft({ ...draft, startsAt: e.target.value })} />
          </label>
          <label className="flex flex-col gap-1 text-[12px] text-ink-muted">
            Ends (optional)
            <input type="datetime-local" className={input} value={draft.endsAt} onChange={(e) => setDraft({ ...draft, endsAt: e.target.value })} />
          </label>
        </div>
        <p className="text-[12px] text-ink-faint">Times use this computer&apos;s time zone. Leave both empty to run until you hide the card.</p>
        {error && <ErrorText>{error}</ErrorText>}
        <div className="flex gap-2">
          <Button onClick={save} disabled={loading}>
            {loading ? "Saving…" : editingId ? "Save changes" : "Add promotion"}
          </Button>
          {editingId && (
            <Button variant="ghost" onClick={reset}>
              Cancel
            </Button>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-[15px] font-semibold">Current promotions</p>
        {promos.length === 0 && <p className="text-[13px] text-ink-muted">No promotions yet.</p>}
        {promos.map((p) => (
          <div key={p.id} className="flex items-center justify-between gap-3 rounded-tile border border-border-strong px-3 py-2">
            <div className="min-w-0">
              <p className="truncate text-[14px] font-medium">
                {p.title} {!p.enabled && <span className="text-ink-faint">(hidden)</span>}
              </p>
              <p className="truncate text-[12px] text-ink-faint">
                #{p.sortOrder} · {p.actionTarget} · {p.views} views · {p.clicks} taps
              </p>
              {(p.startsAt || p.endsAt) && (
                <p className="truncate text-[12px] text-ink-faint">
                  {p.startsAt ? `From ${describeTime(p.startsAt)}` : "From now"}
                  {p.endsAt ? ` until ${describeTime(p.endsAt)}` : " with no end"}
                </p>
              )}
            </div>
            <div className="flex shrink-0 gap-3 text-[13px] font-semibold">
              <button type="button" className="text-accent" onClick={() => edit(p)}>
                Edit
              </button>
              <button type="button" className="text-accent" onClick={() => toggle(p)}>
                {p.enabled ? "Hide" : "Show"}
              </button>
              <button type="button" className="text-danger" onClick={() => remove(p)}>
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
