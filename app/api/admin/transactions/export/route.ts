import { NextResponse } from "next/server";
import { withAdminAuth } from "@/lib/auth/admin-route-helper";
import { recordAuditLog } from "@/lib/security/audit";
import { checkRateLimit } from "@/lib/rate-limit/limiter";
import { countTransactions, EXPORT_LIMIT, exportTransactionRows, parseTxFilters, transactionsToCsv } from "@/lib/admin/transactions";

export const dynamic = "force-dynamic";

/**
 * CSV of whatever the list is currently showing (same filters). Every export is
 * audited, because it puts customer names, emails and phone numbers in a file.
 */
export const GET = withAdminAuth("VIEW_ALL_TRANSACTIONS", async (req, session) => {
  const rate = await checkRateLimit(`tx-export:${session.user.id}`, 10, 600);
  if (!rate.allowed) {
    return NextResponse.json({ error: "You've exported several times in a row. Please wait a few minutes and try again." }, { status: 429 });
  }

  const filters = parseTxFilters(new URL(req.url).searchParams);

  const total = await countTransactions(filters);
  if (total > EXPORT_LIMIT) {
    return NextResponse.json(
      { error: `That's ${total.toLocaleString("en-NG")} transactions, and one export holds up to ${EXPORT_LIMIT.toLocaleString("en-NG")}. Narrow the dates or add a filter, then try again.` },
      { status: 422 }
    );
  }

  const rows = await exportTransactionRows(filters);
  await recordAuditLog({
    actor: `ADMIN:${session.user.id}`,
    action: "TRANSACTIONS_EXPORTED",
    entity: "transaction",
    entityId: "export",
    metadata: { filters, rows: rows.length },
  });

  const stamp = new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" });
  return new NextResponse(transactionsToCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="transactions-${stamp}.csv"`,
      "Cache-Control": "no-store",
    },
  });
});
