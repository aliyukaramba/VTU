/**
 * Switches two-factor sign-in off for one account, by email:
 *   npm run db:reset-2fa -- someone@example.com
 * For the last-resort case: the only Super Admin lost their phone AND their
 * recovery codes, so nobody is left in the app who can reset them. Like
 * make-admin, this is a CLI on purpose: it needs database access.
 */
import { eq } from "drizzle-orm";
import { db } from "./index";
import { users } from "./schema";

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) throw new Error("Usage: npm run db:reset-2fa -- <email>");

  const user = await db.query.users.findFirst({ where: eq(users.email, email) });
  if (!user) throw new Error(`No user with email ${email}`);
  if (!user.twoFactorEnabled) {
    console.log(`${email} doesn't have two-factor turned on`);
    return;
  }

  await db.update(users).set({ twoFactorEnabled: false, twoFactorSecret: null }).where(eq(users.id, user.id));
  console.log(`Two-factor sign-in is now off for ${email}. They should sign in and set it up again.`);
}

main()
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  })
  .finally(() => process.exit(0));
