import Link from "next/link";
import { desc, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { apiClients, apiKeys, apiLiveApplications, businessMembers, businesses } from "@/lib/db/schema";
import { LiveAccessCard, type LiveStatus } from "@/components/business/LiveAccessCard";
import { requirePageSession } from "@/lib/auth/require-page-session";
import { userHasBusinessPermission } from "@/lib/auth/rbac";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { ApiClientManager } from "@/components/business/ApiClientManager";

export const dynamic = "force-dynamic";

const BASE_URL = `${process.env.NEXT_PUBLIC_APP_URL ?? "https://your-domain.com"}/api/v1`;

/** Where a user creates and revokes API keys, and manages webhooks. Businesses the user cannot manage are not shown. */
export default async function DevelopersPage() {
  const session = await requirePageSession();

  const memberships = await db.query.businessMembers.findMany({ where: eq(businessMembers.userId, session.user.id) });
  const businessIds = memberships.filter((m) => m.acceptedAt).map((m) => m.businessId);
  const businessRows = businessIds.length
    ? await db.query.businesses.findMany({ where: inArray(businesses.id, businessIds) })
    : [];

  const manageable = (
    await Promise.all(
      businessRows.map(async (b) => ({
        business: b,
        canManage: await userHasBusinessPermission(session.user.id, b.id, "MANAGE_API"),
      }))
    )
  )
    .filter((x) => x.canManage)
    .map((x) => x.business);

  const clients = manageable.length
    ? await db.query.apiClients.findMany({ where: inArray(apiClients.businessId, manageable.map((b) => b.id)) })
    : [];
  const keys = clients.length
    ? await db.query.apiKeys.findMany({
        where: inArray(apiKeys.apiClientId, clients.map((c) => c.id)),
        orderBy: [desc(apiKeys.createdAt)],
      })
    : [];

  const applications = manageable.length
    ? await db.query.apiLiveApplications.findMany({
        where: inArray(apiLiveApplications.businessId, manageable.map((b) => b.id)),
        orderBy: [desc(apiLiveApplications.createdAt)],
      })
    : [];
  // Ordered newest first, so the first row per business is its latest application.
  const latestByBusiness = new Map<string, (typeof applications)[number]>();
  for (const a of applications) {
    if (!latestByBusiness.has(a.businessId)) latestByBusiness.set(a.businessId, a);
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Developer API" backHref="/more" />

      <GlassCard className="flex flex-col gap-3">
        <p className="text-[14px] text-ink-muted">
          Create an API client and key here to connect your system to SC Data. Each key is shown once when created. Store
          it somewhere safe. Every request authenticates with <code>Authorization: Bearer &lt;key&gt;</code>.
        </p>
        <p className="text-[13px] text-ink-muted">
          Base URL: <code>{BASE_URL}</code>
        </p>
        <Link href="/developers/docs" className="text-[14px] font-medium text-ink underline">
          Read the API documentation →
        </Link>
      </GlassCard>

      {manageable.length === 0 ? (
        <GlassCard>
          <p className="text-[14px] text-ink-muted">
            You need the MANAGE_API permission on a business to create API keys. Ask the business owner to give it to
            you, or open your business from the Business page.
          </p>
        </GlassCard>
      ) : (
        manageable.map((b) => {
          const latest = latestByBusiness.get(b.id);
          return (
            <section key={b.id} className="flex flex-col gap-3">
              <h2 className="font-display text-[16px] font-semibold">{b.name}</h2>
              <LiveAccessCard
                businessId={b.id}
                initialStatus={(latest?.status ?? "NONE") as LiveStatus}
                initialApplication={
                  latest
                    ? {
                        useCase: latest.useCase,
                        reviewNote: latest.reviewNote,
                        createdAt: latest.createdAt.toISOString(),
                        reviewedAt: latest.reviewedAt?.toISOString() ?? null,
                      }
                    : null
                }
              />
              <ApiClientManager
                businessId={b.id}
                liveApproved={latest?.status === "APPROVED"}
                initialClients={clients
                  .filter((c) => c.businessId === b.id)
                  .map((c) => ({
                    id: c.id,
                    name: c.name,
                    isActive: c.isActive,
                    keys: keys
                      .filter((k) => k.apiClientId === c.id)
                      .map((k) => ({
                        id: k.id,
                        keyPrefix: k.keyPrefix,
                        environment: k.environment,
                        status: k.status,
                        permissions: k.permissions,
                        lastUsedAt: k.lastUsedAt ? k.lastUsedAt.toISOString() : null,
                        createdAt: k.createdAt.toISOString(),
                      })),
                  }))}
              />
            </section>
          );
        })
      )}
    </div>
  );
}
