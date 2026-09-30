/**
 * Run with `tsx lib/db/seed.ts` after migrations. Idempotent — safe to
 * run multiple times (uses onConflictDoNothing on natural keys).
 */
import { db } from "./index";
import { permissions, providers, roles, rolePermissions } from "./schema";
import { eq } from "drizzle-orm";

const PLATFORM_PERMISSIONS = [
  { key: "MANAGE_USERS", description: "Suspend, reinstate, or edit any user account" },
  { key: "MANAGE_PROVIDERS", description: "Configure provider credentials, routing, failover" },
  { key: "MANAGE_PRICING", description: "Edit consumer/business/reseller/API pricing rules" },
  { key: "VIEW_ALL_TRANSACTIONS", description: "View any user's or business's transactions" },
  { key: "ISSUE_REFUNDS", description: "Approve and process refunds" },
  { key: "MANAGE_API_CLIENTS", description: "Create, suspend, or revoke API clients and keys" },
  { key: "VIEW_AUDIT_LOGS", description: "Read the platform audit log" },
  { key: "MANAGE_RISK", description: "Review and resolve fraud/risk events" },
  { key: "MANAGE_SETTINGS", description: "Edit platform-wide settings and maintenance mode" },
  { key: "MANAGE_WITHDRAWALS", description: "Review, pay out, or reject customer withdrawal requests" },
] as const;

const PLATFORM_ROLES = [
  { key: "SUPER_ADMIN", description: "Full platform access", isSystemRole: true, permissionKeys: PLATFORM_PERMISSIONS.map((p) => p.key) },
  { key: "SUPPORT_AGENT", description: "Support ticket handling and read-mostly access", isSystemRole: true, permissionKeys: ["VIEW_ALL_TRANSACTIONS", "VIEW_AUDIT_LOGS"] },
  { key: "RISK_ANALYST", description: "Fraud/risk review", isSystemRole: true, permissionKeys: ["VIEW_ALL_TRANSACTIONS", "MANAGE_RISK", "VIEW_AUDIT_LOGS"] },
  { key: "FINANCE_ADMIN", description: "Pricing and refund management", isSystemRole: true, permissionKeys: ["MANAGE_PRICING", "ISSUE_REFUNDS", "VIEW_ALL_TRANSACTIONS", "MANAGE_WITHDRAWALS"] },
] as const;

async function seedPermissionsAndRoles() {
  for (const perm of PLATFORM_PERMISSIONS) {
    await db.insert(permissions).values(perm).onConflictDoNothing({ target: permissions.key });
  }

  for (const role of PLATFORM_ROLES) {
    await db
      .insert(roles)
      .values({ key: role.key, description: role.description, isSystemRole: role.isSystemRole })
      .onConflictDoNothing({ target: roles.key });

    const roleRow = await db.query.roles.findFirst({ where: eq(roles.key, role.key) });
    if (!roleRow) continue;

    for (const permKey of role.permissionKeys) {
      const permRow = await db.query.permissions.findFirst({ where: eq(permissions.key, permKey) });
      if (!permRow) continue;
      await db
        .insert(rolePermissions)
        .values({ roleId: roleRow.id, permissionId: permRow.id })
        .onConflictDoNothing();
    }
  }
}

async function seedProviders() {
  // AMIGO is the primary production provider (spec §2). MOCK exists
  // purely for local dev / integration tests — see
  // lib/providers/mock/provider.ts — and must never be enabled in an
  // environment with AMIGO_ENVIRONMENT=live.
  await db
    .insert(providers)
    .values([
      { name: "AMIGO", isPrimary: true, isEnabled: true, supportedServices: ["DATA"] },
      { name: "CLUBKONNECT", isPrimary: false, isEnabled: true, supportedServices: ["AIRTIME", "ELECTRICITY", "CABLE"] },
      { name: "MOCK", isPrimary: false, isEnabled: process.env.NODE_ENV !== "production", supportedServices: ["DATA", "AIRTIME", "ELECTRICITY", "CABLE"] },
    ])
    .onConflictDoNothing({ target: providers.name });
}

async function main() {
  console.log("Seeding permissions and roles...");
  await seedPermissionsAndRoles();
  console.log("Seeding providers...");
  await seedProviders();
  console.log("Seed complete.");
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(() => process.exit(0));
