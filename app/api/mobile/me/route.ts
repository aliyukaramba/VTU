import { NextResponse } from "next/server";
import { and, count, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { profiles, transactions, users, wallets } from "@/lib/db/schema";
import { userRoute, HttpError } from "@/lib/http/user-route";

export const dynamic = "force-dynamic";

/**
 * Account, profile and wallet in one call for the app's home screen.
 * The balance is read from the wallet row. It is never computed on the device.
 */
export const GET = userRoute(async (_req, session) => {
  const user = await db.query.users.findFirst({ where: eq(users.id, session.user.id) });
  if (!user) throw new HttpError("We couldn't find your account. Please sign in again.", 401);

  const [profile, wallet, [txnCount]] = await Promise.all([
    db.query.profiles.findFirst({ where: eq(profiles.userId, user.id) }),
    db.query.wallets.findFirst({ where: and(eq(wallets.ownerType, "USER"), eq(wallets.ownerId, user.id)) }),
    db.select({ n: count() }).from(transactions).where(eq(transactions.userId, user.id)),
  ]);

  return NextResponse.json(
    {
      account: {
        id: user.id,
        email: user.email,
        phoneNumber: user.phoneNumber,
        accountType: user.accountType,
        status: user.status,
        emailVerified: user.emailVerifiedAt !== null,
        twoFactorEnabled: user.twoFactorEnabled,
        hasTransactionPin: user.transactionPinHash !== null,
        deletionScheduledAt: user.deletionScheduledAt ? user.deletionScheduledAt.toISOString() : null,
      },
      profile: profile
        ? {
            firstName: profile.firstName,
            lastName: profile.lastName,
            dateOfBirth: profile.dateOfBirth,
            address: profile.address,
          }
        : null,
      wallet: wallet
        ? {
            balanceKobo: wallet.balanceKobo,
            reservedKobo: wallet.reservedKobo,
            currency: wallet.currency,
            isFrozen: wallet.isFrozen,
          }
        : null,
      stats: { transactionCount: Number(txnCount?.n ?? 0) },
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}, "mobile-me");
