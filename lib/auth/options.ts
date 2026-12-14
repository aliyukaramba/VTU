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
import { TWO_FACTOR_INVALID, TWO_FACTOR_REQUIRED } from "@/lib/errors/friendly";

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Credential check shared by NextAuth (web) and the mobile login route. */
export const authorizeCredentials = async (credentials: any, req: any): Promise<any> => {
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

    // Two-factor is enforced here, for web, admin and mobile sign-in alike.
    if (user.twoFactorEnabled) {
      const code = typeof credentials?.totp === "string" ? credentials.totp.trim() : "";
      if (!code) throw new Error(TWO_FACTOR_REQUIRED);
      const second = await verifySecondFactor(user.id, code);
      if (!second.ok) {
        await recordAuditLog({ actor: `USER:${user.id}`, action: "LOGIN_TWO_FACTOR_FAILED", entity: "user", entityId: user.id, ipAddress: ip });
        throw new Error(TWO_FACTOR_INVALID);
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
};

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
      },
      authorize: authorizeCredentials,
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
