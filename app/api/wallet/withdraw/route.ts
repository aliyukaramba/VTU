import { NextResponse } from "next/server";
import { z } from "zod";
import { and, desc, eq } from "drizzle-orm";
import { requireSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { wallets, walletWithdrawals } from "@/lib/db/schema";
import { requestWithdrawal, WithdrawalError } from "@/lib/wallet/withdrawals";
import { InsufficientFundsError, WalletFrozenError } from "@/lib/wallet/errors";
import { checkRateLimit } from "@/lib/rate-limit/limiter";
import { validationResponse } from "@/lib/http/validation";

export const dynamic = "force-dynamic";

async function userWallet(userId: string) {
  return db.query.wallets.findFirst({ where: and(eq(wallets.ownerType, "USER"), eq(wallets.ownerId, userId)) });
}

export async function GET() {
  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json({ error: "Your session has expired. Please sign in again." }, { status: 401 });
  }
  const wallet = await userWallet(session.user.id);
  if (!wallet) return NextResponse.json({ data: [] });

  const rows = await db
    .select({
      id: walletWithdrawals.id,
      amountKobo: walletWithdrawals.amountKobo,
      status: walletWithdrawals.status,
      rejectionReason: walletWithdrawals.rejectionReason,
      createdAt: walletWithdrawals.createdAt,
    })
    .from(walletWithdrawals)
    .where(eq(walletWithdrawals.walletId, wallet.id))
    .orderBy(desc(walletWithdrawals.createdAt))
    .limit(20);
  return NextResponse.json({ data: rows });
}

const schema = z.object({
  amountNaira: z.number().positive(),
  bankCode: z.string().min(3).max(6),
  accountNumber: z.string().length(10),
  pin: z.string().optional(),
});

export async function POST(req: Request) {
  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json({ error: "Your session has expired. Please sign in again." }, { status: 401 });
  }

  // Tight limit: this route both moves money out and checks a PIN, so it is the
  // most attractive target for PIN guessing.
  const rate = await checkRateLimit(`withdraw:${session.user.id}`, 5, 15 * 60);
  if (!rate.allowed) {
    return NextResponse.json({ error: "Too many attempts. Please wait a few minutes and try again." }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return validationResponse(parsed.error);

  const wallet = await userWallet(session.user.id);
  if (!wallet) return NextResponse.json({ error: "We couldn't find your wallet. Please contact support so we can sort it out." }, { status: 500 });

  try {
    const result = await requestWithdrawal({
      userId: session.user.id,
      walletId: wallet.id,
      amountKobo: Math.round(parsed.data.amountNaira * 100),
      bankCode: parsed.data.bankCode,
      accountNumber: parsed.data.accountNumber,
      pin: parsed.data.pin,
    });
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    if (err instanceof WithdrawalError) {
      const status =
        err.code === "PIN_INCORRECT" ? 401 : err.code === "DISABLED" || err.code === "PIN_LOCKED" ? 403 : 422;
      return NextResponse.json({ error: err.message, code: err.code }, { status });
    }
    if (err instanceof InsufficientFundsError) return NextResponse.json({ error: "Your wallet balance is too low for this. Fund your wallet and try again." }, { status: 402 });
    if (err instanceof WalletFrozenError) return NextResponse.json({ error: "Your wallet is temporarily restricted, so this can't go through. Please contact support." }, { status: 403 });
    console.error("[withdraw] unexpected error", err);
    return NextResponse.json({ error: "We couldn't process this request. Your wallet has not been charged." }, { status: 500 });
  }
}
