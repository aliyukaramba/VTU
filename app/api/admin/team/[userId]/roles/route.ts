import { NextResponse } from "next/server";
import { z } from "zod";
import { withAdminAuth } from "@/lib/auth/admin-route-helper";
import { grantRole, TeamError } from "@/lib/admin/team";

export const dynamic = "force-dynamic";

const schema = z.object({ roleKey: z.string().min(1).max(60), reason: z.string().trim().min(5).max(280) });

export const POST = withAdminAuth<{ userId: string }>("MANAGE_ADMINS", async (req, session, { params }) => {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input", details: parsed.error.flatten().fieldErrors }, { status: 422 });
  }
  try {
    await grantRole({ actorId: session.user.id, targetUserId: params.userId, ...parsed.data });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof TeamError) return NextResponse.json({ error: err.message }, { status: err.status });
    throw err;
  }
});
