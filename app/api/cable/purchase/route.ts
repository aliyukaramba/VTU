import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { requireSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { wallets } from "@/lib/db/schema";
import { purchaseCable } from "@/lib/transactions/cable-purchase";
import { checkRateLimit } from "@/lib/rate-limit/limiter";
import { InsufficientFundsError, WalletFrozenError } from "@/lib/wallet/errors";
import { ServiceUnavailableError } from "@/lib/settings/service";

const schema = z.object({
  cableProvider: z.enum(["DSTV", "GOTV", "STARTIMES"]),
  smartcardNumber: z.string().min(8).max(12),
  serviceProductId: z.string().min(1),
  verifiedCustomerName: z.string().optional(),
});

export async function POST(req: Request) {
  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json({ error: "You must be signed in" }, { status: 401 });
  }

  const rate = await checkRateLimit(`cable-purchase:${session.user.id}`, 10, 60);
  if (!rate.allowed) {
    return NextResponse.json({ error: "Too many purchase attempts. Please slow down." }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input", details: parsed.error.flatten().fieldErrors }, { status: 422 });
  }

  const wallet = await db.query.wallets.findFirst({
    where: and(eq(wallets.ownerType, "USER"), eq(wallets.ownerId, session.user.id)),
  });
  if (!wallet) return NextResponse.json({ error: "Wallet not found" }, { status: 500 });

  try {
    const result = await purchaseCable({
      userId: session.user.id,
      walletId: wallet.id,
      cableProvider: parsed.data.cableProvider,
      smartcardNumber: parsed.data.smartcardNumber,
      serviceProductId: parsed.data.serviceProductId,
      priceTier: "consumer",
      verifiedCustomerName: parsed.data.verifiedCustomerName,
    });
    return NextResponse.json(result, { status: result.status === "SUCCESS" ? 200 : 202 });
  } catch (err) {
    if (err instanceof InsufficientFundsError) {
      return NextResponse.json({ error: "Insufficient wallet balance" }, { status: 402 });
    }
    if (err instanceof WalletFrozenError) {
      return NextResponse.json({ error: "This wallet is currently restricted. Contact support." }, { status: 403 });
    }
    if (err instanceof ServiceUnavailableError) {
      return NextResponse.json({ error: `${err.userMessage} You have not been charged.` }, { status: 503 });
    }
    console.error("[cable-purchase] unexpected error", err);
    return NextResponse.json(
      { error: "We couldn't complete this purchase because of a temporary issue. Your wallet has not been charged." },
      { status: 500 }
    );
  }
}
