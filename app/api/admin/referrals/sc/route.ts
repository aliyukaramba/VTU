import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { withAdminAuth } from "@/lib/auth/admin-route-helper";
import { validationResponse } from "@/lib/http/validation";
import { adminAdjustSc, adminSetScFrozen, InsufficientScError } from "@/lib/referrals/service";

export const dynamic = "force-dynamic";

const schema = z
  .object({
    email: z.string().trim().toLowerCase().email("Enter the user's email address.").max(255),
    action: z.enum(["GRANT", "REVOKE", "FREEZE", "UNFREEZE"]),
    amountSc: z.number().int().min(1).max(100_000).optional(),
    reason: z.string().trim().min(5).max(280),
    // One per form submission, so a double-tap can't grant twice.
    idempotencyKey: z.string().min(16).max(80).regex(/^[A-Za-z0-9_-]+$/).optional(),
  })
  .superRefine((v, ctx) => {
    if ((v.action === "GRANT" || v.action === "REVOKE") && !v.amountSc) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["amountSc"], message: "Enter how many SC to grant or revoke." });
    }
    if ((v.action === "GRANT" || v.action === "REVOKE") && !v.idempotencyKey) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["idempotencyKey"], message: "Missing idempotency key." });
    }
  });

/** Admin controls for a user's SC: grant, revoke, freeze and unfreeze. */
export const POST = withAdminAuth("ADJUST_WALLETS", async (req, session) => {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return validationResponse(parsed.error);
  const { email, action, amountSc, reason, idempotencyKey } = parsed.data;

  const user = await db.query.users.findFirst({ where: eq(users.email, email) });
  if (!user) return NextResponse.json({ error: "No user has that email address." }, { status: 404 });
  const userId = user.id;

  // Separation of duties, same rule as wallet adjustments.
  if (userId === session.user.id) {
    return NextResponse.json({ error: "You can't change your own SC. Ask another admin." }, { status: 403 });
  }

  if (action === "FREEZE" || action === "UNFREEZE") {
    await adminSetScFrozen({ userId, frozen: action === "FREEZE", reason, adminUserId: session.user.id });
    return NextResponse.json({ ok: true, frozen: action === "FREEZE" });
  }

  try {
    const result = await adminAdjustSc({
      userId,
      direction: action === "GRANT" ? "CREDIT" : "DEBIT",
      amountSc: amountSc!,
      reason,
      adminUserId: session.user.id,
      idempotencyKey: idempotencyKey!,
    });
    if ("duplicate" in result && result.duplicate) {
      return NextResponse.json({ error: "This adjustment was already applied" }, { status: 409 });
    }
    return NextResponse.json({ ok: true, balanceAfterSc: result.balanceAfterSc });
  } catch (err) {
    if (err instanceof InsufficientScError) {
      return NextResponse.json({ error: `The user only has ${err.available} SC, so you can't revoke ${err.requested}.` }, { status: 422 });
    }
    throw err;
  }
});
