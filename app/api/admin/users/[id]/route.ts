import { NextResponse } from "next/server";
import { z } from "zod";
import { recordAuditLog } from "@/lib/security/audit";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { profiles, transactions, users, wallets } from "@/lib/db/schema";
import { withAdminAuth } from "@/lib/auth/admin-route-helper";
import { validationResponse } from "@/lib/http/validation";

export const dynamic = "force-dynamic";

export const GET = withAdminAuth<{ id: string }>("MANAGE_USERS", async (_req, _session, { params }) => {
  const user = await db.query.users.findFirst({ where: eq(users.id, params.id) });
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

  const [profile, wallet, recentTxns] = await Promise.all([
    db.query.profiles.findFirst({ where: eq(profiles.userId, params.id) }),
    db.query.wallets.findFirst({ where: and(eq(wallets.ownerType, "USER"), eq(wallets.ownerId, params.id)) }),
    db.query.transactions.findMany({ where: eq(transactions.userId, params.id), limit: 10, orderBy: (t, { desc }) => desc(t.createdAt) }),
  ]);

  // Never returns passwordHash, transactionPinHash, or twoFactorSecret — select the columns we actually need instead of the whole row.
  return NextResponse.json({
    user: {
      id: user.id,
      email: user.email,
      phoneNumber: user.phoneNumber,
      status: user.status,
      accountType: user.accountType,
      createdAt: user.createdAt,
      lastLoginAt: user.lastLoginAt,
    },
    profile,
    wallet: wallet ? { balanceKobo: wallet.balanceKobo, reservedKobo: wallet.reservedKobo, isFrozen: wallet.isFrozen } : null,
    recentTransactions: recentTxns,
  });
});

const patchSchema = z.object({
  // Suspending a user does not touch their wallet — funds stay theirs.
  // Freezing the wallet separately is the lever for "block spending
  // without changing account status" (spec §35's wallet-frozen path).
  status: z.enum(["ACTIVE", "SUSPENDED"]).optional(),
  walletFrozen: z.boolean().optional(),
  reason: z.string().min(3).max(280),
});

export const PATCH = withAdminAuth<{ id: string }>("MANAGE_USERS", async (req, session, { params }) => {
  const body = await req.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) return validationResponse(parsed.error);
  if (parsed.data.status === undefined && parsed.data.walletFrozen === undefined) {
    return NextResponse.json({ error: "Nothing to update" }, { status: 422 });
  }

  const user = await db.query.users.findFirst({ where: eq(users.id, params.id) });
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

  if (parsed.data.status) {
    await db.update(users).set({ status: parsed.data.status }).where(eq(users.id, params.id));
    await recordAuditLog({
      actor: `ADMIN:${session.user.id}`,
      action: parsed.data.status === "SUSPENDED" ? "USER_SUSPENDED" : "USER_REINSTATED",
      entity: "user",
      entityId: params.id,
      metadata: { reason: parsed.data.reason },
    });
  }

  if (parsed.data.walletFrozen !== undefined) {
    const wallet = await db.query.wallets.findFirst({ where: and(eq(wallets.ownerType, "USER"), eq(wallets.ownerId, params.id)) });
    if (wallet) {
      await db.update(wallets).set({ isFrozen: parsed.data.walletFrozen }).where(eq(wallets.id, wallet.id));
      await recordAuditLog({
        actor: `ADMIN:${session.user.id}`,
        action: parsed.data.walletFrozen ? "WALLET_FROZEN" : "WALLET_UNFROZEN",
        entity: "wallet",
        entityId: wallet.id,
        metadata: { reason: parsed.data.reason, userId: params.id },
      });
    }
  }

  return NextResponse.json({ ok: true });
});
