import { NextResponse } from "next/server";
import { withAdminAuth } from "@/lib/auth/admin-route-helper";
import { pageOf, readPaging } from "@/lib/admin/paging";
import { listWallets, parseFilter, parseSort } from "@/lib/admin/wallets";

export const dynamic = "force-dynamic";

/** Read-only view of wallet balances. Changing a balance is a separate, audited action (wallet adjustments). */
export const GET = withAdminAuth("VIEW_ALL_TRANSACTIONS", async (req) => {
  const url = new URL(req.url);
  const { limit, offset } = readPaging(url);
  const rows = await listWallets({
    q: url.searchParams.get("q") ?? undefined,
    filter: parseFilter(url.searchParams.get("filter")),
    sort: parseSort(url.searchParams.get("sort")),
    limit,
    offset,
  });
  return NextResponse.json(pageOf(rows, limit));
});
