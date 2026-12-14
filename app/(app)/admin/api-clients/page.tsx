import { KeyRound, ShieldCheck } from "lucide-react";
import { notFound } from "next/navigation";
import { requirePageSession } from "@/lib/auth/require-page-session";
import { userHasPlatformPermission } from "@/lib/auth/rbac";
import { listApiClients } from "@/lib/admin/api-clients";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState, LinkRow, Pill, RowGroup } from "@/components/admin/ui";

export default async function AdminApiClientsPage() {
  const session = await requirePageSession("/admin-login");
  if (!(await userHasPlatformPermission(session.user.id, "MANAGE_API_CLIENTS"))) notFound();

  const clients = await listApiClients();
  const suspended = clients.filter((c) => !c.isActive).length;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="API clients" backHref="/admin" />

      <LinkRow
        href="/admin/api-clients/applications"
        icon={ShieldCheck}
        tone="violet"
        title="Live access applications"
        subtitle="Businesses apply here before they can create live keys"
      />

      {clients.length === 0 ? (
        <EmptyState icon={KeyRound} title="No API clients yet" hint="Businesses create clients and keys from their own Developer API page." />
      ) : (
        <>
          <p className="-mt-3 text-[13px] text-ink-muted">
            {clients.length} client{clients.length === 1 ? "" : "s"}
            {suspended > 0 ? ` · ${suspended} suspended` : ""}
          </p>
          <RowGroup>
            {clients.map((c) => (
              <LinkRow
                key={c.id}
                href={`/admin/api-clients/${c.id}`}
                icon={KeyRound}
                tone={c.isActive ? "blue" : "rose"}
                title={c.name}
                subtitle={`${c.businessName ?? "Unknown business"} · ${c.activeKeys} active key${c.activeKeys === 1 ? "" : "s"} · ${c.requests24h} req/24h`}
                right={
                  <>
                    <Pill tone={c.isActive ? "ok" : "danger"}>{c.isActive ? "Active" : "Suspended"}</Pill>
                    {c.errors24h > 0 && <span className="text-[11px] text-danger">{c.errors24h} errors</span>}
                  </>
                }
              />
            ))}
          </RowGroup>
        </>
      )}
    </div>
  );
}
