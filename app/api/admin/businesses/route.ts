import { NextResponse } from "next/server";
import { desc, ilike } from "drizzle-orm";
import { db } from "@/lib/db";
import { businesses } from "@/lib/db/schema";
import { withAdminAuth } from "@/lib/auth/admin-route-helper";
import { pageOf, readPaging } from "@/lib/admin/paging";

export const dynamic = "force-dynamic";

export const GET = withAdminAuth("MANAGE_USERS", async (req) => {
  const url = new URL(req.url);
  const q = url.searchParams.get("q")?.trim();
  const { limit, offset } = readPaging(url);
  const rows = await db
    .select()
    .from(businesses)
    .where(q ? ilike(businesses.name, `%${q}%`) : undefined)
    .orderBy(desc(businesses.createdAt))
    .limit(limit + 1)
    .offset(offset);
  return NextResponse.json(pageOf(rows, limit));
});
