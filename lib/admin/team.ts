import { and, asc, eq, ilike, or } from "drizzle-orm";
import { db } from "@/lib/db";
import { permissions, profiles, rolePermissions, roles, userRoles, users } from "@/lib/db/schema";
import { getPlatformPermissionKeys } from "@/lib/auth/rbac";
import { recordAuditLog } from "@/lib/security/audit";
import { notifyUser } from "@/lib/notifications/service";
import { disableTwoFactor } from "@/lib/security/two-factor";

/**
 * SUPER_ADMIN is minted from the command line only (`npm run db:make-admin`),
 * by design: there must be no HTTP path that can create one. This screen
 * manages every other role and treats SUPER_ADMIN as read-only.
 */
export const CLI_ONLY_ROLES: readonly string[] = ["SUPER_ADMIN"];

export class TeamError extends Error {
  constructor(message: string, public readonly status: 403 | 404 | 409 | 422) {
    super(message);
    this.name = "TeamError";
  }
}

/** Permissions in `rolePermissionKeys` that the actor does not hold themselves. */
export function missingPermissions(actorKeys: string[], rolePermissionKeys: string[]): string[] {
  const have = new Set(actorKeys);
  return rolePermissionKeys.filter((k) => !have.has(k));
}

export interface RoleInfo {
  id: string;
  key: string;
  description: string;
  cliOnly: boolean;
  permissions: { key: string; description: string }[];
}

export async function getRoleCatalog(): Promise<RoleInfo[]> {
  const rows = await db
    .select({
      id: roles.id,
      key: roles.key,
      description: roles.description,
      permKey: permissions.key,
      permDescription: permissions.description,
    })
    .from(roles)
    .leftJoin(rolePermissions, eq(rolePermissions.roleId, roles.id))
    .leftJoin(permissions, eq(permissions.id, rolePermissions.permissionId))
    .orderBy(asc(roles.key), asc(permissions.key));

  const byId = new Map<string, RoleInfo>();
  for (const r of rows) {
    let role = byId.get(r.id);
    if (!role) {
      role = { id: r.id, key: r.key, description: r.description, cliOnly: CLI_ONLY_ROLES.includes(r.key), permissions: [] };
      byId.set(r.id, role);
    }
    if (r.permKey) role.permissions.push({ key: r.permKey, description: r.permDescription ?? "" });
  }
  // Super admin first, then the rest alphabetically.
  return [...byId.values()].sort((a, b) => Number(b.cliOnly) - Number(a.cliOnly) || a.key.localeCompare(b.key));
}

export interface AdminMember {
  userId: string;
  email: string;
  name: string;
  status: string;
  twoFactorEnabled: boolean;
  roleKeys: string[];
}

/** Everyone holding at least one platform role. */
export async function listAdmins(): Promise<AdminMember[]> {
  const rows = await db
    .select({
      userId: users.id,
      email: users.email,
      status: users.status,
      twoFactorEnabled: users.twoFactorEnabled,
      firstName: profiles.firstName,
      lastName: profiles.lastName,
      roleKey: roles.key,
    })
    .from(userRoles)
    .innerJoin(users, eq(users.id, userRoles.userId))
    .innerJoin(roles, eq(roles.id, userRoles.roleId))
    .leftJoin(profiles, eq(profiles.userId, users.id))
    .orderBy(asc(users.email));

  const byUser = new Map<string, AdminMember>();
  for (const r of rows) {
    const m = byUser.get(r.userId) ?? {
      userId: r.userId,
      email: r.email,
      name: `${r.firstName ?? ""} ${r.lastName ?? ""}`.trim(),
      status: r.status,
      twoFactorEnabled: r.twoFactorEnabled,
      roleKeys: [],
    };
    m.roleKeys.push(r.roleKey);
    byUser.set(r.userId, m);
  }
  return [...byUser.values()];
}

export async function searchUsersForTeam(q: string) {
  const term = q.trim();
  if (term.length < 2) return [];
  return db
    .select({ id: users.id, email: users.email, status: users.status, firstName: profiles.firstName, lastName: profiles.lastName })
    .from(users)
    .leftJoin(profiles, eq(profiles.userId, users.id))
    .where(or(ilike(users.email, `%${term}%`), ilike(users.phoneNumber, `%${term}%`)))
    .limit(20);
}

export async function getUserRoleKeys(userId: string): Promise<string[]> {
  const rows = await db
    .select({ key: roles.key })
    .from(userRoles)
    .innerJoin(roles, eq(roles.id, userRoles.roleId))
    .where(eq(userRoles.userId, userId));
  return rows.map((r) => r.key);
}

async function loadRole(roleKey: string) {
  if (CLI_ONLY_ROLES.includes(roleKey)) {
    throw new TeamError(`${roleKey} can only be granted from the command line (npm run db:make-admin).`, 403);
  }
  const role = await db.query.roles.findFirst({ where: eq(roles.key, roleKey) });
  if (!role) throw new TeamError("Role not found", 404);
  return role;
}

function assertNotSelf(actorId: string, targetUserId: string) {
  if (actorId === targetUserId) throw new TeamError("You can't change your own roles. Ask another admin.", 403);
}

export async function grantRole(params: { actorId: string; targetUserId: string; roleKey: string; reason: string }) {
  const { actorId, targetUserId, roleKey, reason } = params;
  assertNotSelf(actorId, targetUserId);
  const role = await loadRole(roleKey);

  const target = await db.query.users.findFirst({ where: eq(users.id, targetUserId) });
  if (!target) throw new TeamError("User not found", 404);
  if (target.status !== "ACTIVE") throw new TeamError("Only active accounts can be given an admin role.", 409);

  // Privilege-escalation guard: you can only hand out powers you hold yourself.
  const rolePerms = (await getRoleCatalog()).find((r) => r.id === role.id)?.permissions.map((p) => p.key) ?? [];
  const missing = missingPermissions(await getPlatformPermissionKeys(actorId), rolePerms);
  if (missing.length > 0) {
    throw new TeamError(`You can't grant ${roleKey} because it includes permissions you don't have: ${missing.join(", ")}.`, 403);
  }

  const existing = await db.query.userRoles.findFirst({ where: and(eq(userRoles.userId, targetUserId), eq(userRoles.roleId, role.id)) });
  if (existing) throw new TeamError(`${target.email} already has ${roleKey}.`, 409);

  await db.insert(userRoles).values({ userId: targetUserId, roleId: role.id });
  await recordAuditLog({
    actor: `ADMIN:${actorId}`,
    action: "ADMIN_ROLE_GRANTED",
    entity: "user",
    entityId: targetUserId,
    metadata: { roleKey, reason, email: target.email },
  });
}

export async function revokeRole(params: { actorId: string; targetUserId: string; roleKey: string; reason: string }) {
  const { actorId, targetUserId, roleKey, reason } = params;
  assertNotSelf(actorId, targetUserId);
  const role = await loadRole(roleKey);

  const target = await db.query.users.findFirst({ where: eq(users.id, targetUserId) });
  if (!target) throw new TeamError("User not found", 404);

  const existing = await db.query.userRoles.findFirst({ where: and(eq(userRoles.userId, targetUserId), eq(userRoles.roleId, role.id)) });
  if (!existing) throw new TeamError(`${target.email} doesn't have ${roleKey}.`, 409);

  // Admin checks read user_roles on every request, so this takes effect immediately.
  await db.delete(userRoles).where(eq(userRoles.id, existing.id));
  await recordAuditLog({
    actor: `ADMIN:${actorId}`,
    action: "ADMIN_ROLE_REVOKED",
    entity: "user",
    entityId: targetUserId,
    metadata: { roleKey, reason, email: target.email },
  });
}

/**
 * Lost phone AND lost recovery codes: another admin switches two-factor off so the
 * person can sign in and set it up again. Guarded because it is the weakest link:
 * never your own account, and never an account with more power than you have.
 */
export async function resetTwoFactor(params: { actorId: string; targetUserId: string; reason: string }) {
  const { actorId, targetUserId, reason } = params;
  assertNotSelf(actorId, targetUserId);

  const target = await db.query.users.findFirst({ where: eq(users.id, targetUserId) });
  if (!target) throw new TeamError("User not found", 404);
  if (!target.twoFactorEnabled) throw new TeamError(`${target.email} doesn't have two-factor sign-in turned on.`, 409);

  const missing = missingPermissions(await getPlatformPermissionKeys(actorId), await getPlatformPermissionKeys(targetUserId));
  if (missing.length > 0) {
    throw new TeamError("You can't reset two-factor for someone with more access than you. Ask a Super Admin.", 403);
  }

  await disableTwoFactor(targetUserId);
  await recordAuditLog({
    actor: `ADMIN:${actorId}`,
    action: "TWO_FACTOR_RESET_BY_ADMIN",
    entity: "user",
    entityId: targetUserId,
    metadata: { reason, email: target.email },
  });
  await notifyUser(targetUserId, "Two-factor sign-in was reset", "An administrator turned off two-factor sign-in on your account. Please sign in and turn it on again. If you didn't ask for this, contact support right away.");
}
