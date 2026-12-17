"use client";

import { ReceiptText } from "lucide-react";
import { describeService } from "@/lib/transactions/describe";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatNaira } from "@/lib/wallet/money";
import { LinkRow, formatDateTime } from "./ui";
import { PagedSearch } from "./PagedSearch";

interface Row {
  id: string;
  createdAt: string;
  type: string;
  service: string | null;
  status: string;
  amountKobo: number;
  clientReference: string;
  person: string;
  businessName: string | null;
}

/** Filters live in the page's form; this just shows the matching rows and pages through them. */
export function TransactionList({ query }: { query: string }) {
  return (
    <PagedSearch<Row>
      endpoint={`/api/admin/transactions${query ? `?${query}` : ""}`}
      icon={ReceiptText}
      placeholder=""
      ariaLabel="Transactions"
      noun="transactions"
      showSearch={false}
      emptyHint="Try different words, a wider date range, or clear the filters."
      renderRow={(t) => (
        <LinkRow
          href={`/admin/transactions/${t.id}`}
          title={describeService(t.type, t.service)}
          subtitle={`${formatDateTime(t.createdAt)} · ${t.businessName ?? t.person} · ${t.clientReference}`}
          right={
            <>
              <span className="font-display text-[14px] font-semibold">{formatNaira(t.amountKobo)}</span>
              <StatusBadge status={t.status} />
            </>
          }
        />
      )}
    />
  );
}
