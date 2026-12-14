import { ShieldCheck } from "lucide-react";
import { notFound } from "next/navigation";
import { desc, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { apiLiveApplications, businesses } from "@/lib/db/schema";
import { requirePageSession } from "@/lib/auth/require-page-session";
import { userHasPlatformPermission } from "@/lib/auth/rbac";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { ApiApplicationDecision } from "@/components/admin/ApiApplicationDecision";
import { EmptyState, Pill } from "@/components/admin/ui";

export const dynamic = "force-dynamic";

const TONE = { PENDING: "warn", APPROVED: "ok", REJECTED: "danger" } as const;

export default async function AdminApiApplicationsPage() {
  const session = await requirePageSession("/admin-login");
  if (!(await userHasPlatformPermission(session.user.id, "MANAGE_API_CLIENTS"))) notFound();

  const applications = await db.query.apiLiveApplications.findMany({
    orderBy: [desc(apiLiveApplications.createdAt)],
    limit: 100,
  });
  const businessRows = applications.length
    ? await db.query.businesses.findMany({
        where: inArray(businesses.id, [...new Set(applications.map((a) => a.businessId))]),
      })
    : [];
  const nameById = new Map(businessRows.map((b) => [b.id, b.name]));
  const pending = applications.filter((a) => a.status === "PENDING").length;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Live access applications" backHref="/admin/api-clients" />

      {applications.length === 0 ? (
        <EmptyState icon={ShieldCheck} title="No applications yet" hint="Businesses apply for live API access from their Developer API page." />
      ) : (
        <>
          <p className="-mt-3 text-[13px] text-ink-muted">
            {pending > 0 ? `${pending} waiting for a decision` : "Nothing waiting for a decision"}
          </p>
          {applications.map((a) => (
            <GlassCard key={a.id} className="flex flex-col gap-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[15px] font-semibold">{nameById.get(a.businessId) ?? "Unknown business"}</p>
                  <p className="text-[12px] text-ink-faint">
                    Applied {a.createdAt.toLocaleDateString("en-NG")}
                    {a.reviewedAt ? ` · decided ${a.reviewedAt.toLocaleDateString("en-NG")}` : ""}
                  </p>
                </div>
                <Pill tone={TONE[a.status]}>{a.status.charAt(0) + a.status.slice(1).toLowerCase()}</Pill>
              </div>
              <p className="whitespace-pre-wrap text-[14px] text-ink-muted">{a.useCase}</p>
              {a.reviewNote && a.status !== "PENDING" && (
                <p className="text-[13px] text-ink-faint">Note sent: {a.reviewNote}</p>
              )}
              {a.status === "PENDING" && <ApiApplicationDecision applicationId={a.id} />}
            </GlassCard>
          ))}
        </>
      )}
    </div>
  );
}
