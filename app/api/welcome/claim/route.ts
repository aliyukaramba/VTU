import { NextResponse } from "next/server";
import { clientIp, HttpError, userRoute } from "@/lib/http/user-route";
import { claimWelcomeBonus, WelcomeBonusUnavailableError } from "@/lib/welcome/service";

export const dynamic = "force-dynamic";

/** Adds the welcome SC bonus to the signed-in account's wallet. Safe to call again: it pays only once. */
/** The app's own random device ID. Used only to spot several accounts on one device, so it's checked for shape only. */
const DEVICE_ID = /^[A-Za-z0-9_-]{8,100}$/;

export const POST = userRoute(async (req, session) => {
  const rawDevice = req.headers.get("x-device-id") ?? "";
  const deviceId = DEVICE_ID.test(rawDevice) ? rawDevice : undefined;
  try {
    const result = await claimWelcomeBonus(session.user.id, { ip: clientIp(req), deviceId });
    return NextResponse.json({ claimed: true, ...result });
  } catch (err) {
    if (err instanceof WelcomeBonusUnavailableError) throw new HttpError(err.message, 422);
    throw err;
  }
}, "welcome-claim");
