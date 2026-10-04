import { NextResponse } from "next/server";
import { withAdminAuth } from "@/lib/auth/admin-route-helper";
import { pageOf, readPaging } from "@/lib/admin/paging";
import { listTransactionRows, parseTxFilters } from "@/lib/admin/transactions";

export const dynamic = "force-dynamic";

/** Search and filter transactions. `q` matches references, customer name/email/phone, business and service. */
export const GET = withAdminAuth("VIEW_ALL_TRANSACTIONS", async (req) => {
  const url = new URL(req.url);
  const { limit, offset } = readPaging(url);
  const rows = await listTransactionRows(parseTxFilters(url.searchParams), { limit, offset });
  return NextResponse.json(pageOf(rows, limit));
});
