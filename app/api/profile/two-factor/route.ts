import { NextResponse } from "next/server";
import { userRoute } from "@/lib/http/user-route";
import { getTwoFactorStatus } from "@/lib/security/two-factor";

export const dynamic = "force-dynamic";

export const GET = userRoute(async (_req, session) => {
  return NextResponse.json(await getTwoFactorStatus(session.user.id));
}, "two-factor-status");
