import { NextResponse } from "next/server";
import { z } from "zod";
import { withAdminAuth } from "@/lib/auth/admin-route-helper";
import { resetTwoFactor, TeamError } from "@/lib/admin/team";
import { validationResponse } from "@/lib/http/validation";

export const dynamic = "force-dynamic";

const schema = z.object({ reason: z.string().trim().min(5, "Add a short reason (at least 5 characters).").max(280, "Keep the reason under 280 characters.") });

export const DELETE = withAdminAuth<{ userId: string }>("MANAGE_ADMINS", async (req, session, { params }) => {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return validationResponse(parsed.error);
  try {
    await resetTwoFactor({ actorId: session.user.id, targetUserId: params.userId, reason: parsed.data.reason });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof TeamError) return NextResponse.json({ error: err.message }, { status: err.status });
    throw err;
  }
});
