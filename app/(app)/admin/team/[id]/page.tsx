import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { profiles, users } from "@/lib/db/schema";
import { requirePageSession } from "@/lib/auth/require-page-session";
import { userHasPlatformPermission } from "@/lib/auth/rbac";
import { getRoleCatalog, getUserRoleKeys } from "@/lib/admin/team";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { RoleAssignment } from "@/components/admin/RoleAssignment";
import { ResetTwoFactorButton } from "@/components/admin/ResetTwoFactorButton";
import { Avatar, SectionTitle } from "@/components/admin/ui";

export const dynamic = "force-dynamic";

export default async function AdminTeamMemberPage(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const session = await requirePageSession("/admin-login");
  if (!(await userHasPlatformPermission(session.user.id, "MANAGE_ADMINS"))) notFound();

  const user = await db.query.users.findFirst({ where: eq(users.id, params.id) });
  if (!user) notFound();

  const [profile, roles, held] = await Promise.all([
    db.query.profiles.findFirst({ where: eq(profiles.userId, params.id) }),
    getRoleCatalog(),
    getUserRoleKeys(params.id),
  ]);
  const name = `${profile?.firstName ?? ""} ${profile?.lastName ?? ""}`.trim();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={name || user.email} backHref="/admin/team" />

      <GlassCard>
        <div className="flex items-center gap-4">
          <Avatar name={name || user.email} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-semibold">{name || user.email}</p>
            {name && <p className="truncate text-[13px] text-ink-muted">{user.email}</p>}
          </div>
          <StatusBadge status={user.status} />
        </div>
        {user.status !== "ACTIVE" && <p className="mt-3 text-[12px] text-warn">Only active accounts can be given new admin roles.</p>}
      </GlassCard>

      {held.length > 0 && (
        <section>
          <SectionTitle>Two-factor sign-in</SectionTitle>
          <GlassCard className="flex flex-col gap-3">
            <p className="text-[13px] text-ink-muted">
              {user.twoFactorEnabled ? "On. They need a code from their authenticator app to sign in." : "Off. They sign in with just a password."}
            </p>
            {user.twoFactorEnabled && user.id !== session.user.id && <ResetTwoFactorButton userId={user.id} />}
          </GlassCard>
        </section>
      )}

      <section>
        <SectionTitle>Admin roles</SectionTitle>
        <RoleAssignment
          userId={user.id}
          roles={roles}
          held={held}
          isSelf={user.id === session.user.id}
          canAssign={user.status === "ACTIVE" || held.length > 0}
        />
      </section>
    </div>
  );
}
