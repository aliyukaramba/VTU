import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { requireSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { users, wallets } from "@/lib/db/schema";
import { createGiveaway, GiveawayLimitError } from "@/lib/giveaway/create";
import { planGiveaway, UnavailableSizeError } from "@/lib/giveaway/plan";
import { ServiceUnavailableError, getSettings } from "@/lib/settings/service";
import { InsufficientFundsError } from "@/lib/wallet/errors";
import { checkRateLimit } from "@/lib/rate-limit/limiter";
import { enforceVelocityLimits, VelocityLimitError } from "@/lib/risk/velocity";
import { verifyTransactionPin } from "@/lib/auth/pin";
import { validationResponse } from "@/lib/http/validation";

// No network here: each recipient's network is detected from their number, and the price is decided by the server.
const createSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("DATA"),
    dataSize: z.string().min(1).max(20),
    rawRecipientInput: z.string().min(1),
    transactionPin: z.string().optional(),
  }),
  z.object({
    type: z.literal("AIRTIME"),
    amountPerRecipientNaira: z.number().positive(),
    rawRecipientInput: z.string().min(1),
    transactionPin: z.string().optional(),
  }),
]);

export async function POST(req: Request) {
  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json({ error: "Your session has expired. Please sign in again." }, { status: 401 });
  }

  const rate = await checkRateLimit(`giveaway-create:${session.user.id}`, 5, 60);
  if (!rate.allowed) {
    return NextResponse.json({ error: "Too many Giveaways created too quickly. Please slow down." }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return validationResponse(parsed.error);
  }

  const wallet = await db.query.wallets.findFirst({
    where: and(eq(wallets.ownerType, "USER"), eq(wallets.ownerId, session.user.id)),
  });
  if (!wallet) {
    return NextResponse.json({ error: "We couldn't find your wallet. Please contact support so we can sort it out." }, { status: 500 });
  }

  try {
    if (parsed.data.type === "AIRTIME") {
      const amount = Math.round(parsed.data.amountPerRecipientNaira * 100);
      if (amount < 5_000 || amount > 5_000_000) {
        return NextResponse.json({ error: "Airtime per recipient must be between ₦50 and ₦50,000." }, { status: 422 });
      }
    }
    // The plan decides who gets what: each number's network, the plan and price (server-side only), and skipped numbers.
    const plan = await planGiveaway({
      type: parsed.data.type,
      dataSize: parsed.data.type === "DATA" ? parsed.data.dataSize : undefined,
      airtimeAmountKobo: parsed.data.type === "AIRTIME" ? Math.round(parsed.data.amountPerRecipientNaira * 100) : undefined,
      rawRecipientInput: parsed.data.rawRecipientInput,
    });
    if (plan.sendable.length === 0) {
      return NextResponse.json({ error: "None of these numbers can receive this Giveaway. Check the numbers and the data size." }, { status: 422 });
    }

    const estimatedTotalKobo = plan.totalAmountKobo;
    await enforceVelocityLimits(session.user.id, estimatedTotalKobo);

    // Above this total, a user who has set a transaction PIN must confirm it (spec §34).
    const { limits } = await getSettings();
    if (estimatedTotalKobo > limits.giveawayPinThresholdKobo) {
      const user = await db.query.users.findFirst({ where: eq(users.id, session.user.id) });

      if (user?.transactionPinHash) {
        if (!parsed.data.transactionPin) {
          return NextResponse.json({ error: "Enter your transaction PIN to confirm this Giveaway", requiresPin: true }, { status: 428 });
        }
        const validPin = await verifyTransactionPin(user.transactionPinHash, parsed.data.transactionPin);
        if (!validPin) {
          return NextResponse.json({ error: "That PIN isn't right. Please try again." }, { status: 401 });
        }
      }
    }

    const result = await createGiveaway({
      userId: session.user.id,
      walletId: wallet.id,
      type: parsed.data.type,
      plan,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    if (err instanceof InsufficientFundsError) {
      return NextResponse.json({ error: "Your wallet balance is too low for this Giveaway. Fund your wallet and try again." }, { status: 402 });
    }
    if (err instanceof VelocityLimitError) {
      return NextResponse.json({ error: err.message }, { status: 429 });
    }
    if (err instanceof ServiceUnavailableError) {
      return NextResponse.json({ error: `${err.userMessage} You have not been charged.` }, { status: 503 });
    }
    if (err instanceof UnavailableSizeError) {
      return NextResponse.json({ error: err.message }, { status: 422 });
    }
    if (err instanceof GiveawayLimitError) {
      return NextResponse.json({ error: err.message }, { status: 422 });
    }
    console.error("[giveaway-create] failed", err);
    return NextResponse.json(
      { error: "We couldn't create this Giveaway just now. You have not been charged. Please try again in a moment." },
      { status: 500 }
    );
  }
}
