import { and, desc, eq, gte, sum } from "drizzle-orm";
import { db } from "@/lib/db";
import { businesses, profiles, users, walletAdjustments, wallets } from "@/lib/db/schema";

/** Hard ceiling for a single manual adjustment: ₦500,000. Bigger corrections should be split and reviewed. */
export const MAX_ADJUSTMENT_KOBO = 50_000_000;

/** Total an admin may adjust across all wallets in any rolling 24 hours: ₦1,000,000. */
export const MAX_DAILY_ADJUSTMENT_KOBO_PER_ADMIN = 100_000_000;

/** Kobo this admin has already adjusted in the last 24 hours. */
export async function adjustedInLast24hKobo(adminUserId: string): Promise<number> {
  const [row] = await db
    .select({ total: sum(walletAdjustments.amountKobo) })
    .from(walletAdjustments)
    .where(
      and(
        eq(walletAdjustments.performedByUserId, adminUserId),
        gte(walletAdjustments.createdAt, new Date(Date.now() - 24 * 60 * 60 * 1000))
      )
    );
  return Number(row?.total ?? 0);
}

export interface AdjustmentRow {
  id: string;
  createdAt: Date;
  amountKobo: number;
  direction: "CREDIT" | "DEBIT";
  reason: string;
  adminEmail: string | null;
  ownerType: "USER" | "BUSINESS";
  ownerId: string;
  ownerName: string;
}

/** Most recent manual adjustments across the platform, newest first. */
export async function listWalletAdjustments(limit = 100): Promise<AdjustmentRow[]> {
  const rows = await db
    .select({
      id: walletAdjustments.id,
      createdAt: walletAdjustments.createdAt,
      amountKobo: walletAdjustments.amountKobo,
      reason: walletAdjustments.reason,
      performedByUserId: walletAdjustments.performedByUserId,
      ownerType: wallets.ownerType,
      ownerId: wallets.ownerId,
    })
    .from(walletAdjustments)
    .innerJoin(wallets, eq(wallets.id, walletAdjustments.walletId))
    .orderBy(desc(walletAdjustments.createdAt))
    .limit(limit);

  return Promise.all(
    rows.map(async (r) => {
      const [admin, owner] = await Promise.all([
        db.query.users.findFirst({ where: eq(users.id, r.performedByUserId) }),
        r.ownerType === "BUSINESS"
          ? db.query.businesses.findFirst({ where: eq(businesses.id, r.ownerId) })
          : Promise.all([
              db.query.users.findFirst({ where: eq(users.id, r.ownerId) }),
              db.query.profiles.findFirst({ where: eq(profiles.userId, r.ownerId) }),
            ]),
      ]);
      const ownerName = Array.isArray(owner)
        ? `${owner[1]?.firstName ?? ""} ${owner[1]?.lastName ?? ""}`.trim() || owner[0]?.email || r.ownerId
        : (owner?.name ?? r.ownerId);
      // The reason column is stored as "CREDIT: <reason>" / "DEBIT: <reason>".
      const direction = r.reason.startsWith("DEBIT:") ? "DEBIT" : "CREDIT";
      return {
        id: r.id,
        createdAt: r.createdAt,
        amountKobo: r.amountKobo,
        direction,
        reason: r.reason.replace(/^(CREDIT|DEBIT):\s*/, ""),
        adminEmail: admin?.email ?? null,
        ownerType: r.ownerType,
        ownerId: r.ownerId,
        ownerName,
      };
    })
  );
}
