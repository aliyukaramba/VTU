import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { beneficiaries } from "@/lib/db/schema";
import { userRoute, HttpError } from "@/lib/http/user-route";

export const dynamic = "force-dynamic";

/** Removes one of the user's saved numbers. Other users' rows are never matched. */
export const DELETE = userRoute(async (req, session) => {
  const id = new URL(req.url).pathname.split("/").pop() ?? "";
  const deleted = await db
    .delete(beneficiaries)
    .where(and(eq(beneficiaries.id, id), eq(beneficiaries.userId, session.user.id)))
    .returning({ id: beneficiaries.id });
  if (deleted.length === 0) throw new HttpError("Saved number not found.", 404);
  return NextResponse.json({ ok: true });
});
