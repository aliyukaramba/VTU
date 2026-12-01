import { NextResponse } from "next/server";
import { requireSession } from "@/lib/auth/session";
import { getOrCreateReferralCode, getReferralStats, getScSummary } from "@/lib/referrals/service";
import { getSettings } from "@/lib/settings/service";

export const dynamic = "force-dynamic";

/** The signed-in user's referral code, SC balance and referral stats. */
export async function GET() {
  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json({ error: "Your session has expired. Please sign in again." }, { status: 401 });
  }
  const userId = session.user.id;

  const [code, sc, stats, settings] = await Promise.all([
    getOrCreateReferralCode(userId),
    getScSummary(userId),
    getReferralStats(userId),
    getSettings(),
  ]);

  return NextResponse.json({
    code,
    sc,
    stats,
    program: { enabled: settings.referrals.enabled, rewardSc: settings.referrals.rewardSc },
  });
}
