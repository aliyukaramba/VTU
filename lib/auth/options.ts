import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { verifyPassword } from "@/lib/auth/password";
import { env } from "@/lib/env";
import { recordAuditLog } from "@/lib/security/audit";
import { checkLoginRateLimit } from "@/lib/rate-limit/login";
import { verifySecondFactor } from "@/lib/security/two-factor";
import { countRecentAudit } from "@/lib/security/audit-query";
import { notifyUser } from "@/lib/notifications/service";
import { TWO_FACTOR_INVALID, TWO_FACTOR_REQUIRED } from "@/lib/errors/friendly";

export const authOptions: NextAuthOptions = {
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 7 }, // 7 days
  secret: env.NEXTAUTH_SECRET,
  pages: {
    signIn: "/login",
    error: "/login",
  },
  providers: [
    CredentialsProvider({
      name: "Email and password",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
        totp: { label: "Authentication code", type: "text" },
      },
      async authorize(credentials, req) {
        const email = credentials?.email?.trim().toLowerCase();
        const password = credentials?.password;
        if (!email || !password) return null;

        // Brute-force protection keyed on email + IP, independent of
        // any WAF/edge rate limiting — see lib/rate-limit/login.ts.
        const ip = req.headers?.["x-forwarded-for"]?.toString().split(",")[0] ?? "unknown";
        const allowed = await checkLoginRateLimit(email, ip);
        if (!allowed) {
          throw new Error("Too many login attempts. Try again in a few minutes.");
        }

        const user = await db.query.users.findFirst({ where: eq(users.email, email) });

        // Constant-shape response whether the user exists or not, so
        // login timing/behavior doesn't leak account existence.
        const passwordHash = user?.passwordHash ?? "$argon2id$v=19$m=19456,t=2,p=1$invalidinvalidinvalid$invalidinvalidinvalidinvalid";
        const validPassword = await verifyPassword(passwordHash, password);

        if (!user || !validPassword) {
          await recordAuditLog({
            actor: "SYSTEM",
            action: "LOGIN_FAILED",
            entity: "user",
            entityId: user?.id ?? email,
            ipAddress: ip,
          });
          return null;
        }

        if (user.status === "SUSPENDED" || user.status === "DEACTIVATED") {
          throw new Error("This account is not able to sign in. Contact support.");
        }

        // Second factor. Reached only after the password was right, so asking for a
        // code reveals nothing to someone who doesn't already know the password.
        if (user.twoFactorEnabled) {
          const code = credentials?.totp?.trim();
          if (!code) throw new Error(TWO_FACTOR_REQUIRED);

          const recentFailures = await countRecentAudit({
            action: "LOGIN_2FA_FAILED",
            entityId: user.id,
            since: new Date(Date.now() - 15 * 60_000),
          });
          if (recentFailures >= 5) {
            throw new Error("Too many incorrect codes. Please wait about 15 minutes and try again.");
          }

          const second = await verifySecondFactor(user.id, code);
          if (!second.ok) {
            await recordAuditLog({ actor: "SYSTEM", action: "LOGIN_2FA_FAILED", entity: "user", entityId: user.id, ipAddress: ip });
            throw new Error(TWO_FACTOR_INVALID);
          }
          if (second.method === "recovery") {
            await recordAuditLog({ actor: `USER:${user.id}`, action: "LOGIN_RECOVERY_CODE_USED", entity: "user", entityId: user.id, ipAddress: ip });
            await notifyUser(user.id, "Recovery code used", "A recovery code was just used to sign in to your account. If this wasn't you, change your password and contact support.");
          }
        }

        await recordAuditLog({
          actor: `USER:${user.id}`,
          action: "LOGIN_SUCCESS",
          entity: "user",
          entityId: user.id,
          ipAddress: ip,
        });

        return {
          id: user.id,
          email: user.email,
          accountType: user.accountType,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.userId = user.id;
        token.accountType = user.accountType;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.userId as string;
        session.user.accountType = token.accountType as "CONSUMER" | "BUSINESS";
      }
      return session;
    },
  },
  events: {
    // Placeholder hooks for sending "new sign-in" notifications, updating
    // users.lastLoginAt/lastLoginIp, etc. — wired up in lib/notifications.
  },
};
