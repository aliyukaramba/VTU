"use client";

import { useState, type ReactNode } from "react";
import { clsx } from "clsx";
import { Check, ChevronDown, Code2, Copy, KeyRound, Plus } from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { WebhookManager } from "@/components/business/WebhookManager";
import { safeFetch, friendlyError } from "@/lib/errors/client";

export interface ApiKeyView {
  id: string;
  keyPrefix: string;
  environment: "TEST" | "LIVE";
  status: "ACTIVE" | "REVOKED";
  permissions: string[];
  lastUsedAt: string | null;
  createdAt: string;
}

export interface ApiClientView {
  id: string;
  name: string;
  isActive: boolean;
  keys: ApiKeyView[];
}

const KEY_PERMISSIONS = [
  { key: "MAKE_TRANSACTION", label: "Make purchases" },
  { key: "VIEW_TRANSACTIONS", label: "View transactions" },
  { key: "VIEW_WALLET", label: "View wallet" },
] as const;

const PERMISSION_LABEL: Record<string, string> = Object.fromEntries(KEY_PERMISSIONS.map((p) => [p.key, p.label]));

function Pill({ tone, children }: { tone: "ok" | "warn" | "danger" | "muted"; children: ReactNode }) {
  const tones = {
    ok: "bg-emerald-soft text-emerald",
    warn: "bg-warn-soft text-warn",
    danger: "bg-danger-soft text-danger",
    muted: "bg-surface-strong text-ink-muted",
  };
  return <span className={clsx("rounded-pill px-2.5 py-0.5 text-[12px] font-medium", tones[tone])}>{children}</span>;
}

function KeyRow({ k }: { k: ApiKeyView }) {
  return (
    <div className="flex flex-col gap-1.5 rounded-tile bg-surface-strong/60 px-3.5 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <code className="font-mono text-[13px]">{k.keyPrefix}…</code>
        <Pill tone={k.environment === "LIVE" ? "ok" : "warn"}>{k.environment === "LIVE" ? "Live" : "Test"}</Pill>
        {k.status === "REVOKED" && <Pill tone="danger">Revoked</Pill>}
      </div>
      <p className="text-[12px] text-ink-faint">
        {k.permissions.map((p) => PERMISSION_LABEL[p] ?? p).join(" · ")}
        {" · "}
        {k.lastUsedAt ? `Last used ${new Date(k.lastUsedAt).toLocaleDateString("en-NG")}` : "Never used"}
      </p>
    </div>
  );
}

export function ApiClientManager({
  businessId,
  initialClients,
  liveApproved,
}: {
  businessId: string;
  initialClients: ApiClientView[];
  liveApproved: boolean;
}) {
  const [clients, setClients] = useState(initialClients);
  const [newName, setNewName] = useState("");
  const [permissions, setPermissions] = useState<string[]>(["VIEW_TRANSACTIONS"]);
  const [revealed, setRevealed] = useState<{ key: string; environment: "TEST" | "LIVE" } | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function togglePermission(key: string) {
    setPermissions((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  }

  async function createClient() {
    if (!newName.trim()) return;
    setBusy(true);
    setError(null);
    const res = await safeFetch(`/api/business/${businessId}/api-clients`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newName.trim() }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setError(friendlyError(res.status, data, "Couldn't create this API client"));
      return;
    }
    setClients((c) => [...c, { id: data.id, name: data.name, isActive: data.isActive, keys: [] }]);
    setNewName("");
  }

  async function generateKey(clientId: string, environment: "TEST" | "LIVE") {
    setBusy(true);
    setError(null);
    const res = await safeFetch(`/api/business/${businessId}/api-clients/${clientId}/keys`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ environment, permissions }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setError(friendlyError(res.status, data, "Couldn't create a key"));
      return;
    }
    setRevealed({ key: data.fullKey, environment });
    setCopied(false);
    setClients((list) =>
      list.map((c) =>
        c.id === clientId
          ? {
              ...c,
              keys: [
                {
                  id: data.keyPrefix,
                  keyPrefix: data.keyPrefix,
                  environment,
                  status: "ACTIVE" as const,
                  permissions,
                  lastUsedAt: null,
                  createdAt: new Date().toISOString(),
                },
                ...c.keys,
              ],
            }
          : c
      )
    );
  }

  async function copyKey() {
    if (!revealed) return;
    try {
      await navigator.clipboard.writeText(revealed.key);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Couldn't copy automatically. Select the key and copy it by hand.");
    }
  }

  const noPermissions = permissions.length === 0;

  return (
    <div className="flex flex-col gap-4">
      {revealed && (
        <GlassCard className="flex flex-col gap-3 border border-warn/40">
          <div className="flex items-center gap-2 text-[15px] font-semibold">
            <KeyRound size={18} className="text-warn" />
            Your new {revealed.environment === "LIVE" ? "live" : "test"} key
          </div>
          <p className="text-[13px] text-ink-muted">
            Copy it now. For security, it won&apos;t be shown again.
          </p>
          <div className="flex items-center gap-2 rounded-tile bg-surface-strong px-3.5 py-3">
            <code className="flex-1 break-all font-mono text-[13px]">{revealed.key}</code>
            <button
              type="button"
              onClick={copyKey}
              aria-label="Copy key"
              className="tap-scale shrink-0 rounded-pill p-2 text-ink-muted hover:text-ink"
            >
              {copied ? <Check size={18} /> : <Copy size={18} />}
            </button>
          </div>
          <Button variant="secondary" className="self-start" onClick={() => setRevealed(null)}>
            I&apos;ve saved it
          </Button>
        </GlassCard>
      )}

      <GlassCard className="flex flex-col gap-3">
        <div>
          <p className="text-[14px] font-semibold">Permissions for new keys</p>
          <p className="text-[12px] text-ink-faint">Choose what the next key you create is allowed to do.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {KEY_PERMISSIONS.map(({ key, label }) => {
            const on = permissions.includes(key);
            return (
              <button
                key={key}
                type="button"
                aria-pressed={on}
                onClick={() => togglePermission(key)}
                className={clsx(
                  "tap-scale rounded-pill border px-3.5 py-1.5 text-[13px] transition-colors",
                  on ? "border-[#16bac6] bg-[#16bac6]/15 text-ink" : "border-border-strong text-ink-muted hover:text-ink"
                )}
              >
                {label}
              </button>
            );
          })}
        </div>
        {noPermissions && <p className="text-[12px] text-danger">Pick at least one permission to create a key.</p>}
      </GlassCard>

      {clients.length === 0 && (
        <GlassCard>
          <p className="text-[14px] text-ink-muted">
            No API clients yet. An API client is one connection to SC Data, such as your website or app. Add one below, then
            create a test key to start building.
          </p>
        </GlassCard>
      )}

      {clients.map((client) => (
        <GlassCard key={client.id} className="flex flex-col gap-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-tile bg-[var(--tint-sky)] text-[#0d8f9a]">
                <Code2 size={20} />
              </div>
              <div>
                <p className="text-[15px] font-semibold">{client.name}</p>
                <p className="text-[12px] text-ink-faint">
                  {client.keys.length} {client.keys.length === 1 ? "key" : "keys"}
                </p>
              </div>
            </div>
            {!client.isActive && <Pill tone="danger">Deactivated</Pill>}
          </div>

          <div className="flex flex-col gap-2">
            {client.keys.length === 0 ? (
              <p className="text-[13px] text-ink-muted">No keys yet.</p>
            ) : (
              client.keys.map((k) => <KeyRow key={k.id} k={k} />)
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              onClick={() => generateKey(client.id, "TEST")}
              disabled={busy || noPermissions || !client.isActive}
            >
              <Plus size={16} /> New test key
            </Button>
            <Button
              onClick={() => generateKey(client.id, "LIVE")}
              disabled={busy || noPermissions || !client.isActive || !liveApproved}
              title={liveApproved ? undefined : "Apply for live access first"}
            >
              <Plus size={16} /> New live key
            </Button>
          </div>
          {!liveApproved && (
            <p className="text-[12px] text-ink-faint">Live keys unlock once your live access application is approved.</p>
          )}

          <details className="group rounded-tile border border-border-strong px-4 py-3">
            <summary className="flex cursor-pointer list-none items-center justify-between text-[14px] font-medium">
              Webhooks
              <ChevronDown size={18} className="text-ink-muted transition-transform group-open:rotate-180" />
            </summary>
            <div className="mt-4">
              <WebhookManager businessId={businessId} clientId={client.id} />
            </div>
          </details>
        </GlassCard>
      ))}

      <GlassCard className="flex flex-col gap-3">
        <p className="text-[14px] font-semibold">Add an API client</p>
        <Field
          label="Client name"
          placeholder="e.g. Website integration"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
        />
        {error && <p className="text-[13px] text-danger">{error}</p>}
        <Button className="self-start" onClick={createClient} disabled={busy || !newName.trim()}>
          Create API client
        </Button>
      </GlassCard>
    </div>
  );
}
