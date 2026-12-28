import { NextResponse } from "next/server";
import { userRoute } from "@/lib/http/user-route";
import { getWelcomeStatus } from "@/lib/welcome/service";

export const dynamic = "force-dynamic";

/** What the welcome popup should show this account: the admin's text, and the bonus to claim if there is one. */
export const GET = userRoute(async (_req, session) => {
  return NextResponse.json(await getWelcomeStatus(session.user.id));
}, "welcome");
