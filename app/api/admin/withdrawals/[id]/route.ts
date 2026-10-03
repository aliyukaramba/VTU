import { NextResponse } from "next/server";
import { z } from "zod";
import { withAdminAuth } from "@/lib/auth/admin-route-helper";
import { markWithdrawalPaid, rejectWithdrawal, WithdrawalError } from "@/lib/wallet/withdrawals";
import { validationResponse } from "@/lib/http/validation";

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("PAY"), payoutReference: z.string().min(3).max(120) }),
  z.object({ action: z.literal("REJECT"), reason: z.string().min(5).max(280) }),
]);

export const POST = withAdminAuth<{ id: string }>("MANAGE_WITHDRAWALS", async (req, session, { params }) => {
  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return validationResponse(parsed.error);

  try {
    if (parsed.data.action === "PAY") {
      await markWithdrawalPaid(params.id, session.user.id, parsed.data.payoutReference);
    } else {
      await rejectWithdrawal(params.id, session.user.id, parsed.data.reason);
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof WithdrawalError) {
      const status = err.code === "SAME_PERSON" ? 403 : err.code === "NOT_PENDING" ? 409 : 422;
      return NextResponse.json({ error: err.message, code: err.code }, { status });
    }
    throw err;
  }
});
