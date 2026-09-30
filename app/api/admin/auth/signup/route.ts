import { NextResponse } from "next/server";
import { createHash, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { users, profiles, roles, userRoles } from "@/lib/db/schema";
import { hashPassword, isPasswordStrongEnough } from "@/lib/auth/password";
import { checkRateLimit } from "@/lib/rate-limit/limiter";
import { recordAuditLog } from "@/lib/security/audit";
import { env } from "@/lib/env";

const schema = z.object({
  inviteCode: z.string().min(1).max(256),
  email: z.string().email().max(255),
  password: z.string().min(12).max(128),
  firstName: z.string().min(1).max(80),
  lastName: z.string().min(1).max(80),
  phoneNumber: z.string().regex(/^\+234\d{10}$/, "Phone number must be in +234XXXXXXXXXX format"),
});

function codesMatch(provided: string, expected: string): boolean {
  // Hash first so both buffers are the same length for timingSafeEqual.
  const a = createHash("sha256").update(provided).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

/**
 * Invite-code-gated admin registration. Off unless ADMIN_SIGNUP_CODE is set.
 * Grants only the role in ADMIN_SIGNUP_ROLE (never SUPER_ADMIN — that stays
 * a CLI-only grant: `npm run db:make-admin`).
 */
export async function POST(req: Request) {
  const expected = env.ADMIN_SIGNUP_CODE;
  if (!expected) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0] ?? "unknown";

  const rate = await checkRateLimit(`admin-signup:ip:${ip}`, 5, 60 * 60);
  if (!rate.allowed) {
    return NextResponse.json({ error: "Too many attempts. Try again later." }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid input", details: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }
  const { inviteCode, email, password, firstName, lastName, phoneNumber } = parsed.data;
  const normalizedEmail = email.trim().toLowerCase();

  if (!codesMatch(inviteCode, expected)) {
    await recordAuditLog({
      actor: "SYSTEM",
      action: "ADMIN_SIGNUP_DENIED",
      entity: "user",
      entityId: normalizedEmail,
      ipAddress: ip,
    });
    return NextResponse.json({ error: "That invite code isn't valid." }, { status: 403 });
  }

  if (!isPasswordStrongEnough(password)) {
    return NextResponse.json(
      { error: "Password must be at least 12 characters and include a letter and a number" },
      { status: 422 }
    );
  }

  const role = await db.query.roles.findFirst({ where: eq(roles.key, env.ADMIN_SIGNUP_ROLE) });
  if (!role) {
    return NextResponse.json(
      { error: `Role ${env.ADMIN_SIGNUP_ROLE} doesn't exist yet. Run: npm run db:seed` },
      { status: 500 }
    );
  }

  const existing = await db.query.users.findFirst({ where: eq(users.email, normalizedEmail) });
  if (existing) {
    return NextResponse.json({ error: "We couldn't create an account with those details." }, { status: 409 });
  }

  const passwordHash = await hashPassword(password);

  let userId: string;
  try {
    userId = await db.transaction(async (tx) => {
      const [user] = await tx
        .insert(users)
        .values({ email: normalizedEmail, phoneNumber, passwordHash, status: "PENDING_VERIFICATION", accountType: "CONSUMER" })
        .returning();
      if (!user) throw new Error("user insert failed");
      await tx.insert(profiles).values({ userId: user.id, firstName, lastName });
      await tx.insert(userRoles).values({ userId: user.id, roleId: role.id });
      return user.id;
    });
  } catch (err) {
    console.error("[admin-signup] failed", err);
    // Most likely a unique-phone collision; stay vague like the consumer signup.
    return NextResponse.json({ error: "We couldn't create an account with those details." }, { status: 409 });
  }

  await recordAuditLog({
    actor: `USER:${userId}`,
    action: "ADMIN_SIGNUP",
    entity: "user",
    entityId: userId,
    ipAddress: ip,
    metadata: { role: env.ADMIN_SIGNUP_ROLE },
  });

  return NextResponse.json({ id: userId, role: env.ADMIN_SIGNUP_ROLE }, { status: 201 });
}
