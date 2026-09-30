import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { requireSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { wallets } from "@/lib/db/schema";
import { buildGiveawayPreview } from "@/lib/giveaway/preview";

const previewSchema = z.object({
  rawRecipientInput: z.string().min(1),
  amountPerRecipientNaira: z.number().positive(),
});

export async function POST(req: Request) {
  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json({ error: "You must be signed in" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = previewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input", details: parsed.error.flatten().fieldErrors }, { status: 422 });
  }

  const wallet = await db.query.wallets.findFirst({
    where: and(eq(wallets.ownerType, "USER"), eq(wallets.ownerId, session.user.id)),
  });
  if (!wallet) {
    return NextResponse.json({ error: "Wallet not found" }, { status: 500 });
  }

  try {
    const preview = await buildGiveawayPreview({
      rawRecipientInput: parsed.data.rawRecipientInput,
      amountPerRecipientKobo: Math.round(parsed.data.amountPerRecipientNaira * 100),
      walletId: wallet.id,
    });
    return NextResponse.json(preview);
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Could not build preview" }, { status: 422 });
  }
}
