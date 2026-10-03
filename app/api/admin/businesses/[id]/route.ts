import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { apiClients, businessMembers, businesses, users, wallets } from "@/lib/db/schema";
import { withAdminAuth } from "@/lib/auth/admin-route-helper";
import { recordAuditLog } from "@/lib/security/audit";
import { validationResponse } from "@/lib/http/validation";

export const dynamic = "force-dynamic";

export const GET = withAdminAuth<{ id: string }>("MANAGE_USERS", async (_req, _session, { params }) => {
  const business = await db.query.businesses.findFirst({ where: eq(businesses.id, params.id) });
  if (!business) return NextResponse.json({ error: "Business not found" }, { status: 404 });

  const [wallet, members, clients] = await Promise.all([
    db.query.wallets.findFirst({ where: and(eq(wallets.ownerType, "BUSINESS"), eq(wallets.ownerId, params.id)) }),
    db
      .select({ id: businessMembers.id, role: businessMembers.role, email: users.email, acceptedAt: businessMembers.acceptedAt })
      .from(businessMembers)
      .innerJoin(users, eq(users.id, businessMembers.userId))
      .where(eq(businessMembers.businessId, params.id)),
    db.query.apiClients.findMany({ where: eq(apiClients.businessId, params.id) }),
  ]);

  return NextResponse.json({
    business,
    wallet: wallet ? { balanceKobo: wallet.balanceKobo, reservedKobo: wallet.reservedKobo, isFrozen: wallet.isFrozen } : null,
    members,
    apiClients: clients.map((c) => ({ id: c.id, name: c.name, isActive: c.isActive })),
  });
});

const patchSchema = z.object({
  isVerified: z.boolean().optional(),
  walletFrozen: z.boolean().optional(),
  reason: z.string().min(3).max(280),
});

export const PATCH = withAdminAuth<{ id: string }>("MANAGE_USERS", async (req, session, { params }) => {
  const body = await req.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) return validationResponse(parsed.error);

  const business = await db.query.businesses.findFirst({ where: eq(businesses.id, params.id) });
  if (!business) return NextResponse.json({ error: "Business not found" }, { status: 404 });

  if (parsed.data.isVerified !== undefined) {
    await db.update(businesses).set({ isVerified: parsed.data.isVerified }).where(eq(businesses.id, params.id));
    await recordAuditLog({
      actor: `ADMIN:${session.user.id}`,
      action: parsed.data.isVerified ? "BUSINESS_VERIFIED" : "BUSINESS_UNVERIFIED",
      entity: "business",
      entityId: params.id,
      metadata: { reason: parsed.data.reason },
    });
  }

  if (parsed.data.walletFrozen !== undefined) {
    const wallet = await db.query.wallets.findFirst({ where: and(eq(wallets.ownerType, "BUSINESS"), eq(wallets.ownerId, params.id)) });
    if (wallet) {
      await db.update(wallets).set({ isFrozen: parsed.data.walletFrozen }).where(eq(wallets.id, wallet.id));
      await recordAuditLog({
        actor: `ADMIN:${session.user.id}`,
        action: parsed.data.walletFrozen ? "WALLET_FROZEN" : "WALLET_UNFROZEN",
        entity: "wallet",
        entityId: wallet.id,
        metadata: { reason: parsed.data.reason, businessId: params.id },
      });
    }
  }

  // Freezing a business wallet is the practical way to disable its API
  // keys' purchasing power immediately — postLedgerEntry throws
  // WalletFrozenError before any debit, and /api/v1/* routes propagate
  // that as a 403 (see lib/security/api-route-helper.ts). API keys stay
  // listed (for audit/history) but every purchase attempt fails safely.

  return NextResponse.json({ ok: true });
});
