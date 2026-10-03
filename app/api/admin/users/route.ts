import { NextResponse } from "next/server";
import { desc, eq, ilike, or } from "drizzle-orm";
import { db } from "@/lib/db";
import { users, profiles } from "@/lib/db/schema";
import { withAdminAuth } from "@/lib/auth/admin-route-helper";
import { pageOf, readPaging } from "@/lib/admin/paging";

export const dynamic = "force-dynamic";

export const GET = withAdminAuth("MANAGE_USERS", async (req) => {
  const url = new URL(req.url);
  const q = url.searchParams.get("q")?.trim();
  const { limit, offset } = readPaging(url);

  const rows = await db
    .select({
      id: users.id,
      email: users.email,
      phoneNumber: users.phoneNumber,
      status: users.status,
      accountType: users.accountType,
      createdAt: users.createdAt,
      firstName: profiles.firstName,
      lastName: profiles.lastName,
    })
    .from(users)
    .leftJoin(profiles, eq(profiles.userId, users.id))
    .where(q ? or(ilike(users.email, `%${q}%`), ilike(users.phoneNumber, `%${q}%`)) : undefined)
    .orderBy(desc(users.createdAt))
    .limit(limit + 1)
    .offset(offset);

  return NextResponse.json(pageOf(rows, limit));
});
