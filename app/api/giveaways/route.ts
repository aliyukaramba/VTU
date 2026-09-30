import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { requireSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { users, wallets } from "@/lib/db/schema";
import { createGiveaway, GiveawayLimitError } from "@/lib/giveaway/create";
import { ServiceUnavailableError, getSettings } from "@/lib/settings/service";
import { InsufficientFundsError } from "@/lib/wallet/errors";
import { checkRateLimit } from "@/lib/rate-limit/limiter";
import { enforceVelocityLimits, VelocityLimitError } from "@/lib/risk/velocity";
import { parseAndDedupeRecipients } from "@/lib/security/phone";
import { verifyTransactionPin } from "@/lib/auth/pin";

const createSchema = z.object({
  type: z.enum(["DATA", "AIRTIME"]),
  network: z.enum(["MTN", "GLO", "AIRTEL", "9MOBILE"]),
  serviceProductId: z.string().optional(),
  amountPerRecipientNaira: z.number().positive(),
  rawRecipientInput: z.string().min(1),
  transactionPin: z.string().optional(),
});



export async function POST(req: Request) {
  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json({ error: "You must be signed in" }, { status: 401 });
  }

  const rate = await checkRateLimit(`giveaway-create:${session.user.id}`, 5, 60);
  if (!rate.allowed) {
    return NextResponse.json({ error: "Too many Giveaways created too quickly. Please slow down." }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input", details: parsed.error.flatten().fieldErrors }, { status: 422 });
  }
  if (parsed.data.type === "DATA" && !parsed.data.serviceProductId) {
    return NextResponse.json({ error: "serviceProductId is required for a DATA Giveaway" }, { status: 422 });
  }

  const wallet = await db.query.wallets.findFirst({
    where: and(eq(wallets.ownerType, "USER"), eq(wallets.ownerId, session.user.id)),
  });
  if (!wallet) {
    return NextResponse.json({ error: "Wallet not found" }, { status: 500 });
  }

  try {
    const { valid } = parseAndDedupeRecipients(parsed.data.rawRecipientInput);
    const estimatedTotalKobo = Math.round(parsed.data.amountPerRecipientNaira * 100) * valid.length;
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
          return NextResponse.json({ error: "Incorrect transaction PIN" }, { status: 401 });
        }
      }
    }

    const result = await createGiveaway({
      userId: session.user.id,
      walletId: wallet.id,
      type: parsed.data.type,
      network: parsed.data.network,
      serviceProductId: parsed.data.serviceProductId,
      amountPerRecipientKobo: Math.round(parsed.data.amountPerRecipientNaira * 100),
      rawRecipientInput: parsed.data.rawRecipientInput,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    if (err instanceof InsufficientFundsError) {
      return NextResponse.json({ error: "Insufficient wallet balance to cover this Giveaway" }, { status: 402 });
    }
    if (err instanceof VelocityLimitError) {
      return NextResponse.json({ error: err.message }, { status: 429 });
    }
    if (err instanceof ServiceUnavailableError) {
      return NextResponse.json({ error: `${err.userMessage} You have not been charged.` }, { status: 503 });
    }
    if (err instanceof GiveawayLimitError) {
      return NextResponse.json({ error: err.message }, { status: 422 });
    }
    console.error("[giveaway-create] failed", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not create Giveaway" },
      { status: 500 }
    );
  }
}
