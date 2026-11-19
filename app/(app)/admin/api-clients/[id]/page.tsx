import Link from "next/link";
import { and, desc, eq, gte, sql } from "drizzle-orm";
import { notFound } from "next/navigation";
import { Building2, ChevronRight } from "lucide-react";
import { db } from "@/lib/db";
import { apiClients, apiKeys, apiUsage, businesses } from "@/lib/db/schema";
import { requirePageSession } from "@/lib/auth/require-page-session";
import { userHasPlatformPermission } from "@/lib/auth/rbac";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { IconTile } from "@/components/ui/IconTile";
import { ApiClientActions } from "@/components/admin/ApiClientActions";
import { RevokeKeyButton } from "@/components/admin/RevokeKeyButton";
import { DetailList, Pill, RowGroup, SectionTitle, StatTile, formatDateTime } from "@/components/admin/ui";
import { Activity, AlertTriangle, Gauge } from "lucide-react";

export default async function AdminApiClientDetailPage(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const session = await requirePageSession("/admin-login");
  if (!(await userHasPlatformPermission(session.user.id, "MANAGE_API_CLIENTS"))) notFound();

  const client = await db.query.apiClients.findFirst({ where: eq(apiClients.id, params.id) });
  if (!client) notFound();

  const since = new Date(Date.now() - 24 * 60 * 60_000);
  const [business, keys, usageRow] = await Promise.all([
    db.query.businesses.findFirst({ where: eq(businesses.id, client.businessId) }),
    db.select().from(apiKeys).where(eq(apiKeys.apiClientId, client.id)).orderBy(desc(apiKeys.createdAt)),
    db
      .select({
        requests: sql<number>`count(*)::int`,
        errors: sql<number>`count(*) filter (where ${apiUsage.statusCode} >= 500)::int`,
        denied: sql<number>`count(*) filter (where ${apiUsage.statusCode} in (401, 403, 429))::int`,
      })
      .from(apiUsage)
      .innerJoin(apiKeys, eq(apiKeys.id, apiUsage.apiKeyId))
      .where(and(eq(apiKeys.apiClientId, client.id), gte(apiUsage.createdAt, since))),
  ]);
  const u = usageRow[0];
  const allowlist = client.ipAllowlist ?? [];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={client.name} backHref="/admin/api-clients" />

      <GlassCard>
        <div className="flex items-center justify-between gap-3">
          <p className="text-[13px] text-ink-muted">Status</p>
          <Pill tone={client.isActive ? "ok" : "danger"}>{client.isActive ? "Active" : "Suspended"}</Pill>
        </div>
        <div className="mt-4 border-t border-border pt-4">
          <DetailList
            items={[
              { label: "Created", value: formatDateTime(client.createdAt) },
              { label: "Rate limit", value: `${client.rateLimitPerMinute} / minute` },
              { label: "IP allowlist", value: allowlist.length > 0 ? allowlist.join(", ") : "Any IP" },
            ]}
          />
        </div>
        {business && (
          <Link
            href={`/admin/businesses/${business.id}`}
            className="tap-scale mt-4 flex items-center gap-3 rounded-tile bg-surface-strong/70 px-3.5 py-3"
          >
            <IconTile icon={Building2} tone="amber" size="sm" />
            <div className="min-w-0 flex-1">
              <p className="text-[12px] text-ink-faint">Business</p>
              <p className="truncate text-[14px] font-semibold">{business.name}</p>
            </div>
            <ChevronRight size={16} className="text-ink-faint" />
          </Link>
        )}
      </GlassCard>

      <div className="grid grid-cols-3 gap-3">
        <StatTile label="Requests, 24h" value={String(u?.requests ?? 0)} icon={Activity} tone="blue" />
        <StatTile label="Server errors" value={String(u?.errors ?? 0)} icon={AlertTriangle} tone={(u?.errors ?? 0) > 0 ? "rose" : "mint"} />
        <StatTile label="Denied" value={String(u?.denied ?? 0)} hint="401/403/429" icon={Gauge} tone="amber" />
      </div>

      <section>
        <SectionTitle>Controls</SectionTitle>
        <ApiClientActions
          clientId={client.id}
          isActive={client.isActive}
          rateLimitPerMinute={client.rateLimitPerMinute}
          ipAllowlist={allowlist}
        />
      </section>

      <section>
        <SectionTitle>Keys ({keys.length})</SectionTitle>
        {keys.length === 0 ? (
          <p className="text-[13px] text-ink-muted">This client has no keys.</p>
        ) : (
          <RowGroup>
            {keys.map((k) => (
              <div key={k.id} className="flex flex-col gap-2 px-4 py-3">
                <div className="flex items-center justify-between gap-3">
                  <p className="font-mono text-[13px] font-medium">{k.keyPrefix}…</p>
                  <div className="flex items-center gap-1.5">
                    <Pill tone={k.environment === "LIVE" ? "warn" : "muted"}>{k.environment}</Pill>
                    <Pill tone={k.status === "ACTIVE" ? "ok" : "danger"}>{k.status === "ACTIVE" ? "Active" : "Revoked"}</Pill>
                  </div>
                </div>
                <p className="text-[12px] text-ink-faint">
                  {k.status === "REVOKED" && k.revokedAt
                    ? `Revoked ${formatDateTime(k.revokedAt)}`
                    : k.lastUsedAt
                      ? `Last used ${formatDateTime(k.lastUsedAt)}`
                      : "Never used"}{" "}
                  · created {formatDateTime(k.createdAt)}
                </p>
                {k.status === "ACTIVE" && <RevokeKeyButton clientId={client.id} keyId={k.id} keyPrefix={k.keyPrefix} />}
              </div>
            ))}
          </RowGroup>
        )}
      </section>
    </div>
  );
}
