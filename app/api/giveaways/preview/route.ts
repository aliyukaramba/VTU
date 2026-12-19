import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { requireSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { wallets } from "@/lib/db/schema";
import { buildGiveawayPreview } from "@/lib/giveaway/preview";
import { validationResponse } from "@/lib/http/validation";

// No network here: each recipient's network is detected from their number.
const previewSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("DATA"),
    dataSize: z.string().min(1).max(20),
    rawRecipientInput: z.string().min(1),
  }),
  z.object({
    type: z.literal("AIRTIME"),
    amountPerRecipientNaira: z.number().positive(),
    rawRecipientInput: z.string().min(1),
  }),
]);

export async function POST(req: Request) {
  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json({ error: "Your session has expired. Please sign in again." }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = previewSchema.safeParse(body);
  if (!parsed.success) {
    return validationResponse(parsed.error);
  }

  let airtimeAmountKobo: number | undefined;
  if (parsed.data.type === "AIRTIME") {
    airtimeAmountKobo = Math.round(parsed.data.amountPerRecipientNaira * 100);
    if (airtimeAmountKobo < 5_000 || airtimeAmountKobo > 5_000_000) {
      return NextResponse.json({ error: "Airtime per recipient must be between ₦50 and ₦50,000." }, { status: 422 });
    }
  }

  const wallet = await db.query.wallets.findFirst({
    where: and(eq(wallets.ownerType, "USER"), eq(wallets.ownerId, session.user.id)),
  });
  if (!wallet) {
    return NextResponse.json({ error: "We couldn't find your wallet. Please contact support so we can sort it out." }, { status: 500 });
  }

  try {
    const preview = await buildGiveawayPreview({
      type: parsed.data.type,
      dataSize: parsed.data.type === "DATA" ? parsed.data.dataSize : undefined,
      airtimeAmountKobo,
      rawRecipientInput: parsed.data.rawRecipientInput,
      walletId: wallet.id,
    });
    return NextResponse.json(preview);
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Could not build preview" }, { status: 422 });
  }
}
