import { eq, and } from "drizzle-orm";
import { db } from "@/lib/db";
import { businessMembers, permissions, rolePermissions, roles, userRoles, users } from "@/lib/db/schema";
import { env } from "@/lib/env";

/**
 * Business team permissions (spec §45). Keep this list and the seeded
 * `permissions` table in sync — the seed script is the source of truth
 * for what exists; this const is a typed convenience for call sites.
 */
export const BUSINESS_PERMISSIONS = {
  VIEW_WALLET: "VIEW_WALLET",
  FUND_WALLET: "FUND_WALLET",
  MAKE_TRANSACTION: "MAKE_TRANSACTION",
  VIEW_TRANSACTIONS: "VIEW_TRANSACTIONS",
  MANAGE_API: "MANAGE_API",
  MANAGE_TEAM: "MANAGE_TEAM",
  MANAGE_PRICING: "MANAGE_PRICING",
  VIEW_REPORTS: "VIEW_REPORTS",
} as const;

export type BusinessPermission = keyof typeof BUSINESS_PERMISSIONS;

/** Default permission set per team role. OWNER implicitly has everything. */
const ROLE_DEFAULTS: Record<string, BusinessPermission[]> = {
  OWNER: Object.keys(BUSINESS_PERMISSIONS) as BusinessPermission[],
  ADMIN: ["VIEW_WALLET", "FUND_WALLET", "MAKE_TRANSACTION", "VIEW_TRANSACTIONS", "MANAGE_API", "MANAGE_TEAM", "VIEW_REPORTS"],
  FINANCE: ["VIEW_WALLET", "FUND_WALLET", "VIEW_TRANSACTIONS", "VIEW_REPORTS"],
  DEVELOPER: ["MANAGE_API", "VIEW_TRANSACTIONS"],
  STAFF: ["MAKE_TRANSACTION", "VIEW_TRANSACTIONS"],
  VIEWER: ["VIEW_TRANSACTIONS", "VIEW_REPORTS"],
};

export class ForbiddenError extends Error {
  constructor(message = "You do not have permission to perform this action") {
    super(message);
    this.name = "ForbiddenError";
  }
}

/**
 * Checks whether `userId` can perform `permission` within `businessId`.
 * Always resolves from the database (not a cached JWT claim) for
 * anything that debits money or changes team membership — team roles
 * can change mid-session and a stale claim must never authorize a
 * financial action.
 */
export async function userHasBusinessPermission(
  userId: string,
  businessId: string,
  permission: BusinessPermission
): Promise<boolean> {
  const membership = await db.query.businessMembers.findFirst({
    where: and(eq(businessMembers.userId, userId), eq(businessMembers.businessId, businessId)),
  });
  if (!membership || !membership.acceptedAt) return false;

  const allowed = ROLE_DEFAULTS[membership.role] ?? [];
  return allowed.includes(permission);
}

export async function requireBusinessPermission(
  userId: string,
  businessId: string,
  permission: BusinessPermission
): Promise<void> {
  const ok = await userHasBusinessPermission(userId, businessId, permission);
  if (!ok) throw new ForbiddenError();
}

/**
 * Platform-level roles (super admin, support agent, risk analyst, ...),
 * distinct from business team roles. Backed by roles/permissions/user_roles.
 */
export async function getPlatformPermissionKeys(userId: string): Promise<string[]> {
  const rows = await db
    .select({ key: permissions.key })
    .from(userRoles)
    .innerJoin(roles, eq(roles.id, userRoles.roleId))
    .innerJoin(rolePermissions, eq(rolePermissions.roleId, roles.id))
    .innerJoin(permissions, eq(permissions.id, rolePermissions.permissionId))
    .where(eq(userRoles.userId, userId));

  return [...new Set(rows.map((r) => r.key))];
}

export async function userHasPlatformPermission(
  userId: string,
  permissionKey: string
): Promise<boolean> {
  const keys = await getPlatformPermissionKeys(userId);
  return keys.includes(permissionKey);
}

export async function requirePlatformPermission(
  userId: string,
  permissionKey: string
): Promise<void> {
  const ok = await userHasPlatformPermission(userId, permissionKey);
  if (!ok) throw new ForbiddenError();
}

/**
 * One-call guard for admin route handlers: resolves the session AND
 * checks the platform permission, throwing UnauthenticatedError or
 * ForbiddenError as appropriate so callers can map both to the right
 * HTTP status in one catch block (see app/api/admin/**).
 */
export async function requireAdminSession(permissionKey: string) {
  const { requireSession } = await import("@/lib/auth/session");
  const session = await requireSession();
  await requirePlatformPermission(session.user.id, permissionKey);
  // Always required in production. REQUIRE_ADMIN_2FA can also turn it on elsewhere (e.g. staging).
  const require2fa = env.REQUIRE_ADMIN_2FA || env.NODE_ENV === "production";
  if (require2fa && !(await hasTwoFactorEnabled(session.user.id))) {
    throw new ForbiddenError("Turn on two-factor sign-in in your profile to keep using the admin area.");
  }
  return session;
}

export async function hasTwoFactorEnabled(userId: string): Promise<boolean> {
  const row = await db.query.users.findFirst({ where: eq(users.id, userId), columns: { twoFactorEnabled: true } });
  return !!row?.twoFactorEnabled;
}
