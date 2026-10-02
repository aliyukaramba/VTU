import { NextResponse } from "next/server";
import { z } from "zod";
import { withAdminAuth } from "@/lib/auth/admin-route-helper";
import { revokeRole, TeamError } from "@/lib/admin/team";

export const dynamic = "force-dynamic";

const schema = z.object({ reason: z.string().trim().min(5).max(280) });

export const DELETE = withAdminAuth<{ userId: string; roleKey: string }>("MANAGE_ADMINS", async (req, session, { params }) => {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Enter a reason (at least 5 characters)" }, { status: 422 });
  try {
    await revokeRole({ actorId: session.user.id, targetUserId: params.userId, roleKey: params.roleKey, reason: parsed.data.reason });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof TeamError) return NextResponse.json({ error: err.message }, { status: err.status });
    throw err;
  }
});
