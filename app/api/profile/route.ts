import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { profiles } from "@/lib/db/schema";
import { userRoute } from "@/lib/http/user-route";
import { validationResponse } from "@/lib/http/validation";
import { recordAuditLog } from "@/lib/security/audit";

export const dynamic = "force-dynamic";

const text = (max: number) => z.string().trim().max(max, `Keep this under ${max} characters.`);

const schema = z.object({
  firstName: z.string().trim().min(1, "Enter your first name.").max(80, "Keep your first name under 80 characters."),
  lastName: z.string().trim().min(1, "Enter your last name.").max(80, "Keep your last name under 80 characters."),
  dateOfBirth: z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || /^\d{4}-\d{2}-\d{2}$/.test(v), "Enter your date of birth as day, month and year.")
    .refine((v) => {
      if (!v) return true;
      const d = new Date(`${v}T00:00:00Z`);
      return !Number.isNaN(d.getTime()) && d.getTime() <= Date.now() && d.getUTCFullYear() >= 1900;
    }, "That date of birth doesn't look right."),
  address: z
    .object({ line1: text(120).optional(), city: text(80).optional(), state: text(80).optional() })
    .optional(),
});

export const PATCH = userRoute(async (req, session) => {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return validationResponse(parsed.error);

  const { firstName, lastName, dateOfBirth, address } = parsed.data;
  const cleanAddress = address
    ? Object.fromEntries(Object.entries(address).filter(([, v]) => typeof v === "string" && v.length > 0))
    : undefined;

  const values = {
    firstName,
    lastName,
    dateOfBirth: dateOfBirth || null,
    address: cleanAddress && Object.keys(cleanAddress).length ? cleanAddress : null,
  };

  const existing = await db.query.profiles.findFirst({ where: eq(profiles.userId, session.user.id) });
  if (existing) await db.update(profiles).set(values).where(eq(profiles.userId, session.user.id));
  else await db.insert(profiles).values({ userId: session.user.id, ...values });

  await recordAuditLog({ actor: `USER:${session.user.id}`, action: "PROFILE_UPDATED", entity: "user", entityId: session.user.id });
  return NextResponse.json({ ok: true });
}, "profile");
