import { notFound } from "next/navigation";
import { UserCog } from "lucide-react";
import { requirePageSession } from "@/lib/auth/require-page-session";
import { userHasPlatformPermission } from "@/lib/auth/rbac";
import { getRoleCatalog, listAdmins } from "@/lib/admin/team";
import { PageHeader } from "@/components/ui/PageHeader";
import { TeamSearch } from "@/components/admin/TeamSearch";
import { Avatar, EmptyState, LinkRow, Pill, RowGroup, SectionTitle } from "@/components/admin/ui";

export const dynamic = "force-dynamic";

const label = (key: string) => key.replace(/_/g, " ").toLowerCase().replace(/^./, (c) => c.toUpperCase());

export default async function AdminTeamPage() {
  const session = await requirePageSession("/admin-login");
  if (!(await userHasPlatformPermission(session.user.id, "MANAGE_ADMINS"))) notFound();

  const [admins, roles] = await Promise.all([listAdmins(), getRoleCatalog()]);

  return (
    <div className="flex flex-col gap-7">
      <PageHeader title="Team" backHref="/admin" />

      <section>
        <SectionTitle>Admins ({admins.length})</SectionTitle>
        {admins.length === 0 ? (
          <EmptyState icon={UserCog} title="No admins yet" hint="Grant the first one from the command line." />
        ) : (
          <RowGroup>
            {admins.map((a) => (
              <LinkRow
                key={a.userId}
                href={`/admin/team/${a.userId}`}
                title={
                  <span className="flex items-center gap-3">
                    <Avatar name={a.name || a.email} className="!h-10 !w-10 !text-[13px]" />
                    <span className="min-w-0">
                      <span className="block truncate">{a.name || a.email}</span>
                      {a.name && <span className="block truncate text-[12px] font-normal text-ink-faint">{a.email}</span>}
                    </span>
                  </span>
                }
                right={
                  <span className="flex flex-wrap justify-end gap-1">
                    {a.roleKeys.map((k) => (
                      <Pill key={k} tone={k === "SUPER_ADMIN" ? "warn" : "muted"}>
                        {label(k)}
                      </Pill>
                    ))}
                    <Pill tone={a.twoFactorEnabled ? "ok" : "warn"}>{a.twoFactorEnabled ? "2FA on" : "2FA off"}</Pill>
                    {a.status !== "ACTIVE" && <Pill tone="danger">Suspended</Pill>}
                  </span>
                }
              />
            ))}
          </RowGroup>
        )}
      </section>

      <section>
        <SectionTitle>Add an admin</SectionTitle>
        <TeamSearch />
      </section>

      <section>
        <SectionTitle>Roles</SectionTitle>
        <p className="mb-3 text-[13px] text-ink-muted">What each role can do. Pick one on a person&apos;s page to grant or remove it.</p>
        <RowGroup>
          {roles.map((r) => (
            <div key={r.key} className="flex flex-col gap-2 px-4 py-3.5">
              <p className="text-[14px] font-semibold">{label(r.key)}</p>
              <p className="text-[12px] text-ink-muted">{r.description}</p>
              <div className="flex flex-wrap gap-1.5">
                {r.permissions.map((p) => (
                  <span key={p.key} className="rounded-pill bg-surface-strong px-2.5 py-1 text-[11px] font-medium text-ink-muted">
                    {label(p.key)}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </RowGroup>
      </section>
    </div>
  );
}
