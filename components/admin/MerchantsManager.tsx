"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { ErrorText, TextField } from "./ui";
import { safeFetch, friendlyError } from "@/lib/errors/client";

const STATUSES = ["PENDING", "APPROVED", "SUSPENDED", "REJECTED"] as const;
type Status = (typeof STATUSES)[number];

type Row = {
  id: string;
  email: string;
  businessName: string;
  ownerName: string | null;
  shopAddress: string | null;
  status: Status;
  dataDiscountPercent: number;
  approvedAt: string | null;
  createdAt: string;
};

type Detail = {
  merchant: { id: string; status: Status; dataDiscountPercent: number; adminNote: string | null; businessName: string; email: string };
  dataPrices: { serviceProductId: string; priceKobo: number }[];
  plans: { id: string; name: string; network: string | null; providerCostKobo: number }[];
};

/** Admin list of merchants. Pick one to approve, suspend, set the data discount, and set per-plan prices. */
export function MerchantsManager() {
  const [filter, setFilter] = useState<Status | "ALL">("PENDING");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    const q = filter === "ALL" ? "" : `?status=${filter}`;
    const res = await safeFetch(`/api/admin/merchants${q}`);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return setError(friendlyError(res.status, data, "Couldn't load merchants"));
    setRows(data.data as Row[]);
  }, [filter]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        {(["PENDING", "APPROVED", "SUSPENDED", "REJECTED", "ALL"] as const).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setFilter(s)}
            className={`rounded-pill px-3 py-1.5 text-[12px] font-semibold ${filter === s ? "bg-accent text-white" : "bg-surface-strong text-ink-muted"}`}
          >
            {s === "ALL" ? "All" : s.charAt(0) + s.slice(1).toLowerCase()}
          </button>
        ))}
      </div>

      {error && <ErrorText>{error}</ErrorText>}
      {rows === null && !error ? <p className="text-[13px] text-ink-muted">Loading…</p> : null}
      {rows?.length === 0 ? <p className="text-[13px] text-ink-muted">No merchants here yet.</p> : null}

      {rows?.map((r) => (
        <div key={r.id} className="rounded-tile border border-border bg-surface p-3">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-[14px] font-semibold text-ink">{r.businessName}</p>
              <p className="truncate text-[12px] text-ink-muted">{r.email}</p>
              {r.ownerName ? <p className="truncate text-[12px] text-ink-muted">Owner: {r.ownerName}</p> : null}
              {r.shopAddress ? <p className="truncate text-[12px] text-ink-muted">Shop: {r.shopAddress}</p> : null}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span className="text-[12px] text-ink-muted">{r.status}</span>
              <Button variant="secondary" className="!py-1.5 !text-[12px]" onClick={() => setOpenId(openId === r.id ? null : r.id)}>
                {openId === r.id ? "Close" : "Manage"}
              </Button>
            </div>
          </div>
          {openId === r.id ? <MerchantEditor id={r.id} onSaved={() => { setOpenId(null); void load(); }} /> : null}
        </div>
      ))}
    </div>
  );
}

function MerchantEditor({ id, onSaved }: { id: string; onSaved: () => void }) {
  const [detail, setDetail] = useState<Detail | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>("PENDING");
  const [discount, setDiscount] = useState("0");
  const [note, setNote] = useState("");
  const [prices, setPrices] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const res = await safeFetch(`/api/admin/merchants/${id}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return setLoadError(friendlyError(res.status, data, "Couldn't load this merchant"));
      const d = data.data as Detail;
      setDetail(d);
      setStatus(d.merchant.status);
      setDiscount(String(d.merchant.dataDiscountPercent));
      setNote(d.merchant.adminNote ?? "");
      setPrices(Object.fromEntries(d.dataPrices.map((p) => [p.serviceProductId, String(p.priceKobo / 100)])));
    })();
  }, [id]);

  async function save() {
    if (!detail) return;
    setError(null);
    const pct = Number(discount);
    if (!Number.isInteger(pct) || pct < 0 || pct > 100) return setError("Discount must be a whole number from 0 to 100");

    // Only send prices that changed. A cleared box removes the fixed price.
    const original = Object.fromEntries(detail.dataPrices.map((p) => [p.serviceProductId, p.priceKobo]));
    const dataPrices: { serviceProductId: string; priceNaira: number | null }[] = [];
    for (const plan of detail.plans) {
      const raw = (prices[plan.id] ?? "").trim();
      const hadOverride = original[plan.id] !== undefined;
      if (raw === "" && hadOverride) dataPrices.push({ serviceProductId: plan.id, priceNaira: null });
      if (raw !== "") {
        const naira = Number(raw);
        if (!Number.isFinite(naira) || naira < 0) return setError(`Enter a valid price for ${plan.name}`);
        if (!hadOverride || Math.round(naira * 100) !== original[plan.id]) {
          dataPrices.push({ serviceProductId: plan.id, priceNaira: naira });
        }
      }
    }

    setSaving(true);
    const res = await safeFetch(`/api/admin/merchants/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, dataDiscountPercent: pct, adminNote: note.trim() || null, dataPrices }),
    });
    const data = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) return setError(friendlyError(res.status, data, "Couldn't save changes"));
    onSaved();
  }

  if (loadError) return <div className="mt-3"><ErrorText>{loadError}</ErrorText></div>;
  if (!detail) return <p className="mt-3 text-[13px] text-ink-muted">Loading…</p>;

  return (
    <div className="mt-3 flex flex-col gap-4 border-t border-border pt-3">
      <label className="flex flex-col gap-1 text-[12px] font-semibold text-ink-muted">
        Status
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as Status)}
          className="rounded-tile border border-border bg-surface px-3 py-2 text-[14px] text-ink"
        >
          {STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </label>

      <TextField label="Data discount (%)" hint="Off the consumer price for plans with no fixed price" inputMode="numeric" value={discount} onChange={(e) => setDiscount(e.target.value)} />

      <div className="flex flex-col gap-2">
        <p className="text-[12px] font-semibold text-ink-muted">Fixed data prices (₦). Leave blank to use the discount.</p>
        {detail.plans.map((p) => (
          <div key={p.id} className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] text-ink">{p.name}</p>
              <p className="text-[11px] text-ink-faint">Cost ₦{(p.providerCostKobo / 100).toLocaleString("en-NG")}</p>
            </div>
            <input
              inputMode="decimal"
              aria-label={`Merchant price for ${p.name}`}
              value={prices[p.id] ?? ""}
              onChange={(e) => setPrices((prev) => ({ ...prev, [p.id]: e.target.value }))}
              className="w-28 rounded-tile border border-border bg-surface px-3 py-2 text-right text-[14px] text-ink"
            />
          </div>
        ))}
      </div>

      <TextField label="Internal note" hint="Only admins see this" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />

      {error && <ErrorText>{error}</ErrorText>}
      <Button onClick={save} disabled={saving}>{saving ? "Saving…" : "Save changes"}</Button>
    </div>
  );
}
