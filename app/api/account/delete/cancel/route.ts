import { NextResponse } from "next/server";
import { cancelDeletion } from "@/lib/account/deletion";
import { userRoute } from "@/lib/http/user-route";

export const dynamic = "force-dynamic";

/** Cancels a scheduled deletion during the grace period. */
export const POST = userRoute(async (_req, session) => {
  await cancelDeletion(session.user.id);
  return NextResponse.json({ ok: true });
}, "account-delete-cancel");
