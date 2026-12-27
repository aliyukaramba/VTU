import { NextResponse } from "next/server";
import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { transactions } from "@/lib/db/schema";
import { userRoute } from "@/lib/http/user-route";
import { recipientOf } from "@/lib/transactions/describe";

export const dynamic = "force-dynamic";

/** The signed-in merchant's data purchases made at merchant pricing, newest first. */
export const GET = userRoute(async (_req, session) => {
  const rows = await db.query.transactions.findMany({
    where: and(eq(transactions.userId, session.user.id), sql`${transactions.metadata}->>'merchantId' IS NOT NULL`),
    orderBy: [desc(transactions.createdAt)],
    limit: 50,
  });

  return NextResponse.json({
    data: rows.map((t) => ({
      id: t.id,
      createdAt: t.createdAt,
      status: t.status,
      service: t.service,
      amountKobo: t.amountKobo,
      recipient: recipientOf(t.type, t.metadata as Record<string, unknown> | null),
      clientReference: t.clientReference,
    })),
  });
}, "merchant-sales");
