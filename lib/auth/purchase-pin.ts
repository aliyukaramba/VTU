import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { verifyTransactionPin } from "@/lib/auth/pin";
import { checkRateLimit } from "@/lib/rate-limit/limiter";

/**
 * The mobile app sends a bearer token; the web app uses a session cookie. The transaction PIN
 * is enforced for mobile purchases only for now (web purchase forms do not send a PIN yet).
 */
export function isMobileRequest(req: Request): boolean {
  return (req.headers.get("authorization") ?? "").startsWith("Bearer ");
}

/**
 * Checks the transaction PIN before a purchase when the user has set one.
 * Returns a response to send back when the purchase must stop; null when it may continue.
 */
export async function checkPurchasePin(userId: string, pin: string | undefined): Promise<NextResponse | null> {
  const user = await db.query.users.findFirst({ where: eq(users.id, userId), columns: { transactionPinHash: true } });
  if (!user?.transactionPinHash) return null;
  if (!pin) {
    return NextResponse.json({ error: "Enter your transaction PIN to confirm this purchase.", requiresPin: true }, { status: 428 });
  }
  const rate = await checkRateLimit(`purchase-pin:${userId}`, 10, 300);
  if (!rate.allowed) {
    return NextResponse.json({ error: "Too many wrong PIN attempts. Please wait a few minutes." }, { status: 429 });
  }
  const valid = await verifyTransactionPin(user.transactionPinHash, pin);
  if (!valid) {
    return NextResponse.json({ error: "That PIN isn't right. Please try again.", requiresPin: true }, { status: 401 });
  }
  return null;
}
