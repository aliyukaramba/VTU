import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { providers, providerHealthLogs } from "@/lib/db/schema";
import { requireAdminSession, ForbiddenError } from "@/lib/auth/rbac";
import { UnauthenticatedError } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

/**
 * Spec §31: "Admin must be able to see: status, wallet balance,
 * success rate, average response time, failed/pending transactions,
 * provider cost." Reads the last logged health snapshot rather than
 * hitting the live provider on every dashboard load (see
 * the providers' healthCheck() in lib/providers/<name>/provider.ts for what populates these
 * rows — wire that into a cron once traffic justifies it).
 */
export async function GET(req: Request) {
  try {
    await requireAdminSession("MANAGE_PROVIDERS");
  } catch (err) {
    if (err instanceof ForbiddenError) return NextResponse.json({ error: err.message }, { status: 403 });
    if (err instanceof UnauthenticatedError) return NextResponse.json({ error: err.message }, { status: 401 });
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const allProviders = await db.query.providers.findMany();

  const withHealth = await Promise.all(
    allProviders.map(async (p) => {
      const [latest] = await db
        .select()
        .from(providerHealthLogs)
        .where(eq(providerHealthLogs.providerId, p.id))
        .orderBy(desc(providerHealthLogs.checkedAt))
        .limit(1);

      return {
        id: p.id,
        name: p.name,
        isPrimary: p.isPrimary,
        isEnabled: p.isEnabled,
        health: latest
          ? {
              status: latest.status,
              walletBalanceKobo: latest.walletBalanceKobo,
              successRateBps: latest.successRateBps,
              avgResponseMs: latest.avgResponseMs,
              checkedAt: latest.checkedAt,
            }
          : null,
      };
    })
  );

  return NextResponse.json({ data: withHealth });
}
