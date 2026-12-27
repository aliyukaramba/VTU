"use client";

import { useEffect, useState } from "react";
import { safeFetch, friendlyError } from "@/lib/errors/client";
import { formatNaira } from "@/lib/wallet/money";

type Sale = { id: string; createdAt: string; status: string; service: string; amountKobo: number; recipient: string | null; clientReference: string };

/** A merchant's recent data purchases at merchant prices. */
export function MerchantSales() {
  const [rows, setRows] = useState<Sale[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const res = await safeFetch("/api/merchant/sales");
      const body = await res.json().catch(() => ({}));
      if (!res.ok) return setError(friendlyError(res.status, body, "Couldn't load your sales"));
      setRows(body.data as Sale[]);
    })();
  }, []);

  if (error) return <p className="text-[13px] text-danger">{error}</p>;
  if (!rows) return <p className="text-[13px] text-ink-muted">Loading sales…</p>;
  if (rows.length === 0) return <p className="text-[13px] text-ink-muted">No merchant sales yet.</p>;

  const total = rows.filter((r) => r.status === "SUCCESS").reduce((sum, r) => sum + r.amountKobo, 0);

  return (
    <div className="mt-4 flex flex-col gap-3 border-t border-border pt-4">
      <p className="text-[13px] text-ink-muted">Completed merchant purchases shown: {formatNaira(total)}</p>
      {rows.map((r) => (
        <div key={r.id} className="flex items-center justify-between gap-3 text-[13px]">
          <div className="min-w-0">
            <p className="truncate font-semibold text-ink">{r.service.replace("_", " ")}{r.recipient ? ` · ${r.recipient}` : ""}</p>
            <p className="text-[12px] text-ink-faint">{new Date(r.createdAt).toLocaleString("en-NG")} · {r.status}</p>
          </div>
          <span className="shrink-0 font-semibold text-ink">{formatNaira(r.amountKobo)}</span>
        </div>
      ))}
    </div>
  );
}
