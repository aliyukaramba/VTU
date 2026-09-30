import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { users, profiles } from "@/lib/db/schema";
import { hashPassword, isPasswordStrongEnough } from "@/lib/auth/password";
import { getOrCreateWallet } from "@/lib/wallet/service";
import { checkRateLimit } from "@/lib/rate-limit/limiter";
import { recordAuditLog } from "@/lib/security/audit";

const signupSchema = z.object({
  email: z.string().email().max(255),
  password: z.string().min(10).max(128),
  firstName: z.string().min(1).max(80),
  lastName: z.string().min(1).max(80),
  // E.164, validated more strictly by lib/security/phone.ts once a
  // phone-verification (OTP) flow is wired up in a later phase.
  phoneNumber: z.string().regex(/^\+234\d{10}$/, "Phone number must be in +234XXXXXXXXXX format"),
});

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0] ?? "unknown";

  const rate = await checkRateLimit(`signup:ip:${ip}`, 10, 60 * 60);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many signup attempts from this address. Try again later." },
      { status: 429 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = signupSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid input", details: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  const { email, password, firstName, lastName, phoneNumber } = parsed.data;
  const normalizedEmail = email.trim().toLowerCase();

  if (!isPasswordStrongEnough(password)) {
    return NextResponse.json(
      { error: "Password must be at least 10 characters and include a letter and a number" },
      { status: 422 }
    );
  }

  const existing = await db.query.users.findFirst({ where: eq(users.email, normalizedEmail) });
  if (existing) {
    // Deliberately vague: don't confirm which field collided, to avoid
    // leaking account existence via response differences.
    return NextResponse.json(
      { error: "We couldn't create an account with those details." },
      { status: 409 }
    );
  }

  const passwordHash = await hashPassword(password);

  const [user] = await db
    .insert(users)
    .values({
      email: normalizedEmail,
      phoneNumber,
      passwordHash,
      status: "PENDING_VERIFICATION",
      accountType: "CONSUMER",
    })
    .returning();

  if (!user) {
    return NextResponse.json({ error: "Failed to create account" }, { status: 500 });
  }

  await db.insert(profiles).values({ userId: user.id, firstName, lastName });

  // Wallet provisioning is idempotent (unique on ownerType+ownerId) and
  // deliberately outside the user-insert transaction: if this step
  // fails, the user still exists and a retried/backfill job can create
  // the wallet without re-running signup.
  await getOrCreateWallet("USER", user.id);

  await recordAuditLog({
    actor: `USER:${user.id}`,
    action: "SIGNUP",
    entity: "user",
    entityId: user.id,
    ipAddress: ip,
  });

  // TODO(phase-5): send email/phone verification instead of returning
  // PENDING_VERIFICATION and letting the user proceed unverified.
  return NextResponse.json(
    { id: user.id, email: user.email, status: user.status },
    { status: 201 }
  );
}
