import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { transactions } from "@/lib/db/schema";
import { requirePageSession } from "@/lib/auth/require-page-session";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ReceiptActions, type ReceiptRow } from "@/components/receipt/ReceiptActions";
import { formatNaira } from "@/lib/wallet/money";
import { customerFacingReason } from "@/lib/transactions/failure-reason";
import { describeService, recipientOf } from "@/lib/transactions/describe";

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-border py-3 text-[14px] last:border-none">
      <span className="shrink-0 text-ink-muted">{label}</span>
      <span className="min-w-0 max-w-[65%] break-all text-right font-medium">{value}</span>
    </div>
  );
}

export default async function ReceiptPage(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const session = await requirePageSession();

  const txn = await db.query.transactions.findFirst({ where: eq(transactions.id, params.id) });
  if (!txn || txn.userId !== session.user.id) notFound();

  const metadata = (txn.metadata ?? {}) as Record<string, unknown>;
  const token = typeof metadata.token === "string" ? metadata.token : null;
  const serviceName = describeService(txn.type, txn.service, metadata);
  // Airtime and data receipts show the number they were sent to. Electricity and cable show their own rows below.
  const recipient = txn.type === "AIRTIME" || txn.type === "DATA" ? recipientOf(txn.type, metadata) : null;
  const summary =
    `${serviceName} — ${formatNaira(txn.amountKobo)} — ${txn.status}\n` +
    (recipient ? `Sent to: ${recipient}\n` : "") +
    `Ref: ${txn.clientReference}` +
    (token ? `\nToken: ${token}` : "");

  const rows: ReceiptRow[] = [
    { label: "Transaction ID", value: txn.id },
    { label: "Date", value: new Date(txn.createdAt).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" }) },
    { label: "Service", value: serviceName },
    ...(recipient ? [{ label: "Sent to", value: recipient }] : []),
    ...(typeof metadata.network === "string" ? [{ label: "Network", value: metadata.network }] : []),
    ...(typeof metadata.meterNumber === "string" ? [{ label: "Meter number", value: metadata.meterNumber }] : []),
    ...(typeof metadata.smartcardNumber === "string" ? [{ label: "Smartcard number", value: metadata.smartcardNumber }] : []),
    ...(typeof metadata.verifiedCustomerName === "string" ? [{ label: "Customer", value: metadata.verifiedCustomerName }] : []),
    { label: "Reference", value: txn.clientReference },
    ...(txn.providerReference ? [{ label: "Provider reference", value: txn.providerReference }] : []),
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Receipt" backHref="/activity" />

      <GlassCard className="text-center">
        <p className="text-[13px] text-ink-muted">{txn.status === "SUCCESS" ? "Amount delivered" : "Amount"}</p>
        <p className="font-display mt-1 text-[32px] font-semibold">{formatNaira(txn.amountKobo)}</p>
        <div className="mt-3 flex justify-center">
          <StatusBadge status={txn.status} />
        </div>
      </GlassCard>

      {token && txn.status === "SUCCESS" && (
        <GlassCard className="text-center">
          <p className="text-[13px] text-ink-muted">Your meter token — enter this on your meter</p>
          <p className="font-display mt-2 select-all break-all text-[24px] font-semibold tracking-wider">{token}</p>
          {typeof metadata.units === "string" && <p className="mt-2 text-[13px] text-ink-muted">{metadata.units}</p>}
        </GlassCard>
      )}

      <GlassCard>
        {rows.map((r) => (
          <Row key={r.label} label={r.label} value={r.value} />
        ))}
      </GlassCard>

      {txn.status === "PENDING_RECONCILIATION" && (
        <p className="text-[13px] text-accent">
          We&apos;re still confirming this with the network provider. Your wallet is only affected once we know the outcome.
        </p>
      )}
      {txn.status === "FAILED" && (
        <GlassCard>
          <p className="text-[13px] text-ink-muted">Why it failed</p>
          <p className="mt-1 text-[15px] font-medium">
            {customerFacingReason(metadata.providerMessage) ?? "The purchase couldn't be completed."}
          </p>
          <p className="mt-2 text-[13px] text-ink-muted">This purchase wasn&apos;t completed and your wallet was refunded.</p>
        </GlassCard>
      )}

      <ReceiptActions
        summary={summary}
        title="Receipt"
        amount={formatNaira(txn.amountKobo)}
        amountCaption={txn.status === "SUCCESS" ? "Amount delivered" : "Amount"}
        status={txn.status}
        statusLabel={txn.status === "SUCCESS" ? "Delivered" : txn.status === "FAILED" ? "Failed" : "Pending"}
        rows={rows}
        fileName={`receipt-${txn.id}.png`}
      />
    </div>
  );
}
