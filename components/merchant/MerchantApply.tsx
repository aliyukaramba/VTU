"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Field, FormNotice } from "@/components/ui/Field";
import { safeFetch, friendlyError } from "@/lib/errors/client";
import { MerchantSales } from "./MerchantSales";
import { MerchantBadge } from "./MerchantBadge";

type Status = { status: "PENDING" | "APPROVED" | "SUSPENDED" | "REJECTED"; businessName: string; dataDiscountPercent: number | null };

/** Apply to become a merchant, and see where the application or the merchant account stands. */
export function MerchantApply() {
  const [state, setState] = useState<{ loaded: boolean; data: Status | null }>({ loaded: false, data: null });
  const [name, setName] = useState("");
  const [owner, setOwner] = useState("");
  const [address, setAddress] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const res = await safeFetch("/api/merchant");
    const body = await res.json().catch(() => ({}));
    setState({ loaded: true, data: res.ok ? (body.data as Status | null) : null });
  }

  useEffect(() => {
    void load();
  }, []);

  async function apply(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (name.trim().length < 2) return setError("Enter your business name");
    if (owner.trim().length < 2) return setError("Enter the owner's full name");
    if (address.trim().length < 5) return setError("Enter your shop address");
    setBusy(true);
    const res = await safeFetch("/api/merchant", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ businessName: name.trim(), ownerName: owner.trim(), shopAddress: address.trim() }),
    });
    const body = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setError(friendlyError(res.status, body, "Couldn't send your application"));
    await load();
  }

  if (!state.loaded) return <p className="text-[13px] text-ink-muted">Loading…</p>;

  const m = state.data;
  if (m?.status === "APPROVED") {
    return (
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-[15px] font-semibold text-ink">{m.businessName}</p>
          <MerchantBadge />
        </div>
        <p className="text-[13px] text-ink-muted">
          You&apos;re an approved merchant. Data plans cost you {m.dataDiscountPercent ?? 0}% less than the usual price, and some plans may have a fixed merchant price.
        </p>
        <MerchantSales />
      </div>
    );
  }
  if (m?.status === "PENDING") {
    return <p className="text-[13px] text-ink-muted">Your application for {m.businessName} is under review. We&apos;ll let you know once it&apos;s approved.</p>;
  }
  if (m?.status === "SUSPENDED") {
    return <p className="text-[13px] text-ink-muted">Your merchant account is paused. Please contact SC Data support for help.</p>;
  }
  if (m?.status === "REJECTED") {
    return <p className="text-[13px] text-ink-muted">We couldn&apos;t approve your merchant application. Please contact SC Data support if you&apos;d like to talk to us.</p>;
  }

  return (
    <form onSubmit={apply} className="flex flex-col gap-4">
      <p className="text-[13px] text-ink-muted">
        Buy data at merchant prices when you&apos;re approved. Tell us your business name and we&apos;ll review it.
      </p>
      <Field label="Business name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
      <Field label="Owner full name" value={owner} onChange={(e) => setOwner(e.target.value)} maxLength={80} />
      <Field label="Shop address" value={address} onChange={(e) => setAddress(e.target.value)} maxLength={200} />
      {error && <FormNotice kind="error">{error}</FormNotice>}
      <Button type="submit" disabled={busy}>{busy ? "Sending…" : "Apply to be a merchant"}</Button>
    </form>
  );
}
