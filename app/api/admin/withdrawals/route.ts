import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { walletWithdrawals } from "@/lib/db/schema";
import { withAdminAuth } from "@/lib/auth/admin-route-helper";

export const dynamic = "force-dynamic";

export const GET = withAdminAuth("MANAGE_WITHDRAWALS", async (req) => {
  const status = new URL(req.url).searchParams.get("status") ?? "PENDING";
  const rows = await db
    .select()
    .from(walletWithdrawals)
    .where(eq(walletWithdrawals.status, status))
    .orderBy(desc(walletWithdrawals.createdAt))
    .limit(100);
  return NextResponse.json({ data: rows });
});
