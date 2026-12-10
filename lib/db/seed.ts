/**
 * Run with `tsx lib/db/seed.ts` after migrations. Idempotent — safe to
 * run multiple times (uses onConflictDoNothing on natural keys).
 */
import { db } from "./index";
import { sql } from "drizzle-orm";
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
  { key: "ADJUST_WALLETS", description: "Manually credit or debit a customer or business wallet" },
  { key: "MANAGE_ADMINS", description: "Grant or revoke admin roles for other people" },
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
  // SMARTTECK and BOLTNET both sell data (DATA_PROVIDER picks which one is used for new purchases).
  // VTPASS sells airtime, electricity and cable (sandbox or live per VTPASS_ENVIRONMENT).
  await db
    .insert(providers)
    .values([
      { name: "SMARTTECK", isPrimary: true, isEnabled: true, supportedServices: ["DATA"] },
      { name: "BOLTNET", isPrimary: false, isEnabled: true, supportedServices: ["DATA"] },
      { name: "VTPASS", isPrimary: false, isEnabled: true, supportedServices: ["AIRTIME", "ELECTRICITY", "CABLE"] },
    ])
    .onConflictDoNothing({ target: providers.name });

  // Older setups may have rows for providers we no longer ship. Remove the ones nothing refers to.
  // A provider with transactions or plans is kept: history must keep pointing at a real row.
  const removed = await db.execute(sql`
    delete from providers p
    where p.name not in ('SMARTTECK', 'BOLTNET', 'VTPASS')
      and not exists (select 1 from provider_transactions t where t.provider_id = p.id)
      and not exists (select 1 from service_products s where s.provider_id = p.id)
    returning p.name
  `);
  const names = (removed.rows ?? removed) as { name: string }[];
  if (Array.isArray(names) && names.length) console.log(`Removed unused providers: ${names.map((r) => r.name).join(", ")}`);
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
