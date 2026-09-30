/**
 * Grants a platform role to an existing user, by email:
 *   npm run db:make-admin -- someone@example.com [ROLE_KEY]
 * ROLE_KEY defaults to SUPER_ADMIN. Run the seed script first (it
 * creates the roles). This is deliberately a CLI and not an API route:
 * the first admin has to come from someone with database access, and
 * there should be no HTTP path that can mint one.
 */
import { and, eq } from "drizzle-orm";
import { db } from "./index";
import { roles, userRoles, users } from "./schema";

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  const roleKey = process.argv[3] ?? "SUPER_ADMIN";
  if (!email) throw new Error("Usage: npm run db:make-admin -- <email> [ROLE_KEY]");

  const user = await db.query.users.findFirst({ where: eq(users.email, email) });
  if (!user) throw new Error(`No user with email ${email} — they need to sign up first`);

  const role = await db.query.roles.findFirst({ where: eq(roles.key, roleKey) });
  if (!role) throw new Error(`Role ${roleKey} not found — run: npm run db:seed`);

  const existing = await db.query.userRoles.findFirst({
    where: and(eq(userRoles.userId, user.id), eq(userRoles.roleId, role.id)),
  });
  if (existing) {
    console.log(`${email} already has ${roleKey}`);
    return;
  }

  await db.insert(userRoles).values({ userId: user.id, roleId: role.id });
  console.log(`Granted ${roleKey} to ${email}`);
}

main()
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  })
  .finally(() => process.exit(0));
