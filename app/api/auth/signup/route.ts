import { NextResponse } from "next/server";
import { z } from "zod";
import { eq, or } from "drizzle-orm";
import { db } from "@/lib/db";
import { users, profiles } from "@/lib/db/schema";
import { hashPassword, isPasswordStrongEnough } from "@/lib/auth/password";
import { getOrCreateWallet } from "@/lib/wallet/service";
import { checkRateLimit } from "@/lib/rate-limit/limiter";
import { recordAuditLog } from "@/lib/security/audit";
import { normalizeNigerianPhone } from "@/lib/security/phone";
import { sendVerificationCode } from "@/lib/verification/service";
import { sendWelcomeEmail } from "@/lib/verification/delivery";
import { validationResponse } from "@/lib/http/validation";
import { attachReferral, findReferrerIdByCode, grantWelcomeBonus, InvalidReferralCodeError } from "@/lib/referrals/service";

const signupSchema = z.object({
  email: z.string().trim().email("Enter a valid email address.").max(255, "That email address is too long."),
  password: z.string().min(10, "Your password must be at least 10 characters.").max(128, "Keep your password under 128 characters."),
  firstName: z.string().trim().min(1, "Enter your first name.").max(80, "Keep your first name under 80 characters."),
  lastName: z.string().trim().min(1, "Enter your last name.").max(80, "Keep your last name under 80 characters."),
  // Any common Nigerian format is accepted (0801..., 801..., 234801..., +234801...)
  // and normalized to E.164 below, so nobody is bounced for typing a leading 0.
  phoneNumber: z.string().trim().min(1, "Enter your phone number.").max(20, "That phone number is too long."),
  // Optional: the code of the friend who referred this user.
  referralCode: z.string().trim().max(32).optional(),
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
    return validationResponse(parsed.error);
  }

  const { email, password, firstName, lastName } = parsed.data;
  const normalizedEmail = email.trim().toLowerCase();

  // Checked before anything is created, so a bad code is reported without leaving a half-made account.
  let referrerId: string | null = null;
  if (parsed.data.referralCode) {
    try {
      referrerId = await findReferrerIdByCode(parsed.data.referralCode);
    } catch (err) {
      if (err instanceof InvalidReferralCodeError) {
        return NextResponse.json({ error: "That referral code isn't valid. Check it, or leave the field empty." }, { status: 422 });
      }
      throw err;
    }
  }

  const phoneNumber = normalizeNigerianPhone(parsed.data.phoneNumber);
  if (!phoneNumber) {
    return NextResponse.json(
      { error: "That phone number doesn't look right. Use a Nigerian number like 08012345678." },
      { status: 422 }
    );
  }

  if (!isPasswordStrongEnough(password)) {
    return NextResponse.json(
      { error: "Choose a password with at least 10 characters, including a letter and a number." },
      { status: 422 }
    );
  }

  // Deliberately vague: don't confirm which field collided (email or phone),
  // to avoid leaking account existence via response differences.
  const COLLISION = {
    error: "We couldn't create an account with those details. If you already have an account, try signing in instead.",
  };
  const existing = await db.query.users.findFirst({
    where: or(eq(users.email, normalizedEmail), eq(users.phoneNumber, phoneNumber)),
  });
  if (existing) return NextResponse.json(COLLISION, { status: 409 });

  const passwordHash = await hashPassword(password);

  let user: typeof users.$inferSelect | undefined;
  try {
    [user] = await db
      .insert(users)
      .values({
        email: normalizedEmail,
        phoneNumber,
        passwordHash,
        status: "PENDING_VERIFICATION",
        accountType: "CONSUMER",
      })
      .returning();
  } catch (err) {
    // Two signups racing past the check above: the unique index still protects us.
    if (typeof err === "object" && err !== null && (err as { code?: string }).code === "23505") {
      return NextResponse.json(COLLISION, { status: 409 });
    }
    throw err;
  }

  if (!user) {
    return NextResponse.json({ error: "We couldn't create your account just now. Please try again in a moment." }, { status: 500 });
  }

  await db.insert(profiles).values({ userId: user.id, firstName, lastName });

  // Wallet provisioning is idempotent (unique on ownerType+ownerId) and
  // deliberately outside the user-insert transaction: if this step
  // fails, the user still exists and a retried/backfill job can create
  // the wallet without re-running signup.
  await getOrCreateWallet("USER", user.id);

  // Welcome SC bonus, if the admin has it on. Best effort: a failure must not block signup.
  await grantWelcomeBonus(user.id).catch((err) => console.error("[signup] welcome bonus failed", err));

  if (referrerId) {
    // Best effort: a failure here must not block signup. The user just won't be linked to the referrer.
    await attachReferral(user.id, referrerId).catch((err) => console.error("[signup] failed to attach referral", err));
  }

  await recordAuditLog({
    actor: `USER:${user.id}`,
    action: "SIGNUP",
    entity: "user",
    entityId: user.id,
    ipAddress: ip,
  });

  // Send the email code right away so the customer can verify as soon as they
  // land in the app. Best effort: signup must succeed even if email delivery is
  // down, and the profile page lets them request a code again.
  await sendVerificationCode(user.id, "EMAIL", ip, firstName).catch(() => {});

  // Welcome email, also best effort.
  await sendWelcomeEmail(user.email, firstName).catch((err) => console.error("[signup] welcome email failed", err));

  return NextResponse.json(
    { id: user.id, email: user.email, status: user.status },
    { status: 201 }
  );
}
