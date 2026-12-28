import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { merchants, users, MERCHANT_STATUSES, type MerchantStatus } from "@/lib/db/schema";
import { withAdminAuth } from "@/lib/auth/admin-route-helper";

export const dynamic = "force-dynamic";

/** Merchants, newest first. Optional ?status=PENDING|APPROVED|SUSPENDED|REJECTED. */
export const GET = withAdminAuth("MANAGE_PRICING", async (req) => {
  const status = new URL(req.url).searchParams.get("status");
  const filter = status && (MERCHANT_STATUSES as readonly string[]).includes(status) ? (status as MerchantStatus) : null;

  const rows = await db
    .select({
      id: merchants.id,
      userId: merchants.userId,
      email: users.email,
      businessName: merchants.businessName,
      ownerName: merchants.ownerName,
      shopAddress: merchants.shopAddress,
      status: merchants.status,
      dataDiscountPercent: merchants.dataDiscountPercent,
      adminNote: merchants.adminNote,
      approvedAt: merchants.approvedAt,
      createdAt: merchants.createdAt,
    })
    .from(merchants)
    .innerJoin(users, eq(users.id, merchants.userId))
    .where(filter ? eq(merchants.status, filter) : undefined)
    .orderBy(desc(merchants.createdAt))
    .limit(200);

  return NextResponse.json({ data: rows });
});
