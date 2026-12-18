import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { businesses, users, wallets } from "@/lib/db/schema";
import { withAdminAuth } from "@/lib/auth/admin-route-helper";
import { recordAuditLog } from "@/lib/security/audit";
import { adminAdjustWallet } from "@/lib/wallet/service";
import { DuplicateReferenceError, InsufficientFundsError, WalletFrozenError } from "@/lib/wallet/errors";
import { nairaToKobo, formatNaira } from "@/lib/wallet/money";
import {
  adjustedInLast24hKobo,
  listWalletAdjustments,
  MAX_ADJUSTMENT_KOBO,
  MAX_DAILY_ADJUSTMENT_KOBO_PER_ADMIN,
} from "@/lib/admin/wallet-adjustments";
import { validationResponse } from "@/lib/http/validation";

export const dynamic = "force-dynamic";

export const GET = withAdminAuth("ADJUST_WALLETS", async () => {
  return NextResponse.json({ data: await listWalletAdjustments() });
});

const schema = z.object({
  ownerType: z.enum(["USER", "BUSINESS"]),
  ownerId: z.string().min(1),
  direction: z.enum(["CREDIT", "DEBIT"]),
  // Naira with at most 2 decimals; converted to integer kobo before anything else touches it.
  amountNaira: z
    .number()
    .positive()
    .refine((n) => Math.round(n * 100) / 100 === n, "Use at most 2 decimal places"),
  reason: z.string().trim().min(5).max(280),
  // One per form submission: makes a double-tap or retry safe.
  idempotencyKey: z.string().min(16).max(80).regex(/^[A-Za-z0-9_-]+$/),
});

export const POST = withAdminAuth("ADJUST_WALLETS", async (req, session) => {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return validationResponse(parsed.error);
  }
  const { ownerType, ownerId, direction, amountNaira, reason, idempotencyKey } = parsed.data;
  const amountKobo = nairaToKobo(amountNaira);

  if (amountKobo > MAX_ADJUSTMENT_KOBO) {
    return NextResponse.json(
      { error: `A single adjustment can't exceed ${formatNaira(MAX_ADJUSTMENT_KOBO)}. Split it into smaller ones.` },
      { status: 422 }
    );
  }

  // Daily cap per admin, so one account can't move large sums in many small steps.
  const usedToday = await adjustedInLast24hKobo(session.user.id);
  if (usedToday + amountKobo > MAX_DAILY_ADJUSTMENT_KOBO_PER_ADMIN) {
    return NextResponse.json(
      {
        error: `This would take you over the daily adjustment limit of ${formatNaira(MAX_DAILY_ADJUSTMENT_KOBO_PER_ADMIN)} (you have used ${formatNaira(usedToday)} in the last 24 hours). Ask another admin or try again later.`,
      },
      { status: 422 }
    );
  }

  // Separation of duties: nobody adjusts their own wallet.
  if (ownerType === "USER" && ownerId === session.user.id) {
    return NextResponse.json({ error: "You can't adjust your own wallet. Ask another admin." }, { status: 403 });
  }

  const owner =
    ownerType === "USER"
      ? await db.query.users.findFirst({ where: eq(users.id, ownerId) })
      : await db.query.businesses.findFirst({ where: eq(businesses.id, ownerId) });
  if (!owner) return NextResponse.json({ error: `${ownerType === "USER" ? "User" : "Business"} not found` }, { status: 404 });

  const wallet = await db.query.wallets.findFirst({ where: and(eq(wallets.ownerType, ownerType), eq(wallets.ownerId, ownerId)) });
  if (!wallet) return NextResponse.json({ error: "This account has no wallet yet" }, { status: 404 });

  try {
    const entry = await adminAdjustWallet({
      walletId: wallet.id,
      direction,
      amountKobo,
      reason,
      adminUserId: session.user.id,
      idempotencyKey,
    });

    await recordAuditLog({
      actor: `ADMIN:${session.user.id}`,
      action: direction === "CREDIT" ? "WALLET_ADJUSTED_CREDIT" : "WALLET_ADJUSTED_DEBIT",
      entity: "wallet",
      entityId: wallet.id,
      metadata: {
        reason,
        amountKobo,
        ownerType,
        ownerId,
        balanceBeforeKobo: entry.balanceBeforeKobo,
        balanceAfterKobo: entry.balanceAfterKobo,
        ledgerEntryId: entry.id,
      },
    });

    return NextResponse.json({ ok: true, balanceBeforeKobo: entry.balanceBeforeKobo, balanceAfterKobo: entry.balanceAfterKobo });
  } catch (err) {
    if (err instanceof DuplicateReferenceError) {
      return NextResponse.json({ error: "This adjustment was already applied. Refresh to see the new balance." }, { status: 409 });
    }
    if (err instanceof WalletFrozenError) {
      return NextResponse.json({ error: "This wallet is frozen. Unfreeze it before adjusting." }, { status: 409 });
    }
    if (err instanceof InsufficientFundsError) {
      return NextResponse.json(
        { error: `The wallet only has ${formatNaira(err.availableKobo)}, so it can't be debited ${formatNaira(err.requestedKobo)}.` },
        { status: 409 }
      );
    }
    throw err; // withAdminAuth logs it and returns a generic 500
  }
});
