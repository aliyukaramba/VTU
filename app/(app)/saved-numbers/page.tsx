"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { Trash2 } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { safeFetch, friendlyError } from "@/lib/errors/client";

type Saved = { id: string; nickname: string; phone: string; network: "MTN" | "GLO" | "AIRTEL" | "9MOBILE" };

const NETWORKS: Saved["network"][] = ["MTN", "GLO", "AIRTEL", "9MOBILE"];

export default function SavedNumbersPage() {
  const [items, setItems] = useState<Saved[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [nickname, setNickname] = useState("");
  const [phone, setPhone] = useState("");
  const [network, setNetwork] = useState<Saved["network"]>("MTN");
  const [saving, setSaving] = useState(false);

  async function load() {
    try {
      const r = await safeFetch("/api/mobile/beneficiaries");
      const body = await r.json();
      if (!r.ok) return setError(friendlyError(r.status, body, "Couldn't load your saved numbers"));
      setItems(body.data ?? []);
      setError(null);
    } catch {
      setError("Couldn't load your saved numbers. Check your connection and try again.");
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function add(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const r = await safeFetch("/api/mobile/beneficiaries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nickname, phone, network }),
      });
      const body = await r.json();
      if (!r.ok) return setError(friendlyError(r.status, body, "Couldn't save this number"));
      setNickname("");
      setPhone("");
      await load();
    } catch {
      setError("Couldn't save this number. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  async function remove(id: string) {
    setError(null);
    try {
      const r = await safeFetch(`/api/mobile/beneficiaries/${id}`, { method: "DELETE" });
      const body = await r.json().catch(() => ({}));
      if (!r.ok) return setError(friendlyError(r.status, body, "Couldn't remove this number"));
      await load();
    } catch {
      setError("Couldn't remove this number. Check your connection and try again.");
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Saved numbers" backHref="/more" />

      <GlassCard className="flex flex-col gap-4">
        <h2 className="text-[15px] font-semibold text-ink">Add a number</h2>
        <form onSubmit={add} className="flex flex-col gap-4">
          <Field label="Name" placeholder="e.g. Mum" maxLength={30} value={nickname} onChange={(e) => setNickname(e.target.value)} required />
          <Field label="Phone number" placeholder="08012345678" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required />
          <div className="flex flex-col gap-1.5">
            <span className="text-[13px] text-ink-muted">Network</span>
            <div role="radiogroup" aria-label="Network" className="grid grid-cols-4 gap-2">
              {NETWORKS.map((n) => {
                const on = n === network;
                return (
                  <button
                    key={n}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setNetwork(n)}
                    className={on ? "tap-scale rounded-pill bg-accent py-2 text-[13px] font-bold text-white" : "tap-scale rounded-pill bg-surface-strong py-2 text-[13px] font-semibold text-ink-muted"}
                  >
                    {n === "9MOBILE" ? "9mobile" : n.charAt(0) + n.slice(1).toLowerCase()}
                  </button>
                );
              })}
            </div>
          </div>
          <Button type="submit" fullWidth disabled={saving || !nickname.trim() || !phone.trim()}>
            {saving ? "Saving…" : "Save number"}
          </Button>
        </form>
      </GlassCard>

      {error ? <p role="alert" className="text-[14px] text-danger">{error}</p> : null}

      <section className="flex flex-col gap-3">
        <h2 className="px-1 text-[13px] font-semibold uppercase tracking-wide text-ink-muted">Your numbers</h2>
        {items === null ? (
          <GlassCard className="h-20 animate-pulse" />
        ) : items.length === 0 ? (
          <GlassCard>
            <p className="text-[14px] text-ink-muted">No saved numbers yet. Save the numbers you top up often, and they will show as quick picks on Airtime and Data.</p>
          </GlassCard>
        ) : (
          items.map((b) => (
            <GlassCard key={b.id} className="flex items-center gap-3 p-4">
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-[15px] font-semibold text-ink">{b.nickname}</span>
                <span className="text-[13px] text-ink-muted">
                  {b.phone} · {b.network === "9MOBILE" ? "9mobile" : b.network.charAt(0) + b.network.slice(1).toLowerCase()}
                </span>
              </div>
              <Link href="/airtime" className="tap-scale rounded-pill bg-accent-soft px-3 py-1.5 text-[13px] font-semibold text-accent">
                Top up
              </Link>
              <button type="button" aria-label={`Remove ${b.nickname}`} onClick={() => remove(b.id)} className="tap-scale flex h-9 w-9 items-center justify-center rounded-full text-danger">
                <Trash2 size={18} />
              </button>
            </GlassCard>
          ))
        )}
      </section>
    </div>
  );
}
