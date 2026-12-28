import { NextResponse } from "next/server";
import { clientIp, HttpError, userRoute } from "@/lib/http/user-route";
import { claimWelcomeBonus, WelcomeBonusUnavailableError } from "@/lib/welcome/service";

export const dynamic = "force-dynamic";

/** Adds the welcome SC bonus to the signed-in account's wallet. Safe to call again: it pays only once. */
export const POST = userRoute(async (req, session) => {
  try {
    const result = await claimWelcomeBonus(session.user.id, clientIp(req));
    return NextResponse.json({ claimed: true, ...result });
  } catch (err) {
    if (err instanceof WelcomeBonusUnavailableError) throw new HttpError(err.message, 422);
    throw err;
  }
}, "welcome-claim");
