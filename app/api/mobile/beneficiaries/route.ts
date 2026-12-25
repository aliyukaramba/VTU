import { NextResponse } from "next/server";
import { z } from "zod";
import { and, asc, count, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { beneficiaries } from "@/lib/db/schema";
import { userRoute, HttpError } from "@/lib/http/user-route";
import { validationResponse } from "@/lib/http/validation";
import { normalizeNigerianPhone } from "@/lib/security/phone";

export const dynamic = "force-dynamic";

const MAX_SAVED = 20;

const createSchema = z.object({
  nickname: z.string().trim().min(1, "Give this number a name.").max(30, "Keep the name under 30 characters."),
  phone: z.string().trim().min(1, "Enter a phone number."),
  network: z.enum(["MTN", "GLO", "AIRTEL", "9MOBILE"]),
});

/** The user's saved numbers, by nickname. */
export const GET = userRoute(async (_req, session) => {
  const rows = await db
    .select({ id: beneficiaries.id, nickname: beneficiaries.nickname, phone: beneficiaries.phone, network: beneficiaries.network })
    .from(beneficiaries)
    .where(eq(beneficiaries.userId, session.user.id))
    .orderBy(asc(beneficiaries.nickname));
  return NextResponse.json({ data: rows });
});

/** Saves a number. The phone is stored in one canonical format, so the same number cannot be saved twice. */
export const POST = userRoute(async (req, session) => {
  const parsed = createSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return validationResponse(parsed.error);

  const phone = normalizeNigerianPhone(parsed.data.phone);
  if (!phone) throw new HttpError("Enter a valid Nigerian phone number.", 422);

  const userId = session.user.id;
  const [countRow] = await db.select({ total: count() }).from(beneficiaries).where(eq(beneficiaries.userId, userId));
  const total = countRow?.total ?? 0;
  if (total >= MAX_SAVED) throw new HttpError(`You can save up to ${MAX_SAVED} numbers.`, 422);

  const existing = await db
    .select({ id: beneficiaries.id })
    .from(beneficiaries)
    .where(and(eq(beneficiaries.userId, userId), eq(beneficiaries.phone, phone)))
    .limit(1);
  if (existing.length > 0) throw new HttpError("This number is already saved.", 409);

  const [row] = await db
    .insert(beneficiaries)
    .values({ userId, nickname: parsed.data.nickname, phone, network: parsed.data.network })
    .returning({ id: beneficiaries.id, nickname: beneficiaries.nickname, phone: beneficiaries.phone, network: beneficiaries.network });

  return NextResponse.json({ data: row }, { status: 201 });
});
