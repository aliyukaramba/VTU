import { NextResponse } from "next/server";
import { desc, ilike } from "drizzle-orm";
import { db } from "@/lib/db";
import { businesses } from "@/lib/db/schema";
import { withAdminAuth } from "@/lib/auth/admin-route-helper";

export const dynamic = "force-dynamic";

export const GET = withAdminAuth("MANAGE_USERS", async (req) => {
  const q = new URL(req.url).searchParams.get("q")?.trim();
  const rows = await db
    .select()
    .from(businesses)
    .where(q ? ilike(businesses.name, `%${q}%`) : undefined)
    .orderBy(desc(businesses.createdAt))
    .limit(50);
  return NextResponse.json({ data: rows });
});
