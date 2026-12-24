import { NextResponse } from "next/server";
import { z } from "zod";
import { requireCurrentPassword } from "@/lib/auth/reauth";
import { requestDeletion } from "@/lib/account/deletion";
import { userRoute } from "@/lib/http/user-route";
import { validationResponse } from "@/lib/http/validation";

export const dynamic = "force-dynamic";

const schema = z.object({
  password: z.string().min(1, "Enter your password to delete your account."),
  acknowledgedForfeit: z.boolean().default(false),
});

/** Asks to delete the account after a grace period. Needs the password again. */
export const POST = userRoute(async (req, session) => {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return validationResponse(parsed.error);

  await requireCurrentPassword(session.user.id, parsed.data.password, "account-delete");
  const scheduledAt = await requestDeletion(session.user.id, parsed.data.acknowledgedForfeit);
  return NextResponse.json({ ok: true, scheduledAt: scheduledAt.toISOString() });
}, "account-delete");
