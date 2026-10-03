import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { requireSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { hashTransactionPin, verifyTransactionPin } from "@/lib/auth/pin";
import { recordAuditLog } from "@/lib/security/audit";
import { checkRateLimit } from "@/lib/rate-limit/limiter";

const schema = z.object({
  currentPin: z.string().optional(), // required only when changing an existing PIN
  newPin: z.string().regex(/^\d{4,6}$/),
});

export async function POST(req: Request) {
  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json({ error: "Your session has expired. Please sign in again." }, { status: 401 });
  }

  const rate = await checkRateLimit(`pin-change:${session.user.id}`, 5, 300);
  if (!rate.allowed) {
    return NextResponse.json({ error: "Too many attempts. Please wait a few minutes and try again." }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Your PIN must be 4 to 6 digits." }, { status: 422 });
  }

  const user = await db.query.users.findFirst({ where: eq(users.id, session.user.id) });
  if (!user) return NextResponse.json({ error: "We couldn't find your account. Please sign in again." }, { status: 404 });

  if (user.transactionPinHash) {
    if (!parsed.data.currentPin) {
      return NextResponse.json({ error: "Enter your current PIN to change it." }, { status: 422 });
    }
    const valid = await verifyTransactionPin(user.transactionPinHash, parsed.data.currentPin);
    if (!valid) return NextResponse.json({ error: "That current PIN isn't right." }, { status: 401 });
  }

  let newHash: string;
  try {
    newHash = await hashTransactionPin(parsed.data.newPin);
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Invalid PIN" }, { status: 422 });
  }

  await db.update(users).set({ transactionPinHash: newHash }).where(eq(users.id, session.user.id));

  await recordAuditLog({
    actor: `USER:${session.user.id}`,
    action: user.transactionPinHash ? "TRANSACTION_PIN_CHANGED" : "TRANSACTION_PIN_SET",
    entity: "user",
    entityId: session.user.id,
  });

  return NextResponse.json({ set: true });
}
