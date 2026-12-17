import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSession } from "@/lib/auth/session";
import { getOpenFunding, initiateWalletFunding } from "@/lib/payments/service";
import { checkRateLimit } from "@/lib/rate-limit/limiter";
import { env } from "@/lib/env";
import { validationResponse } from "@/lib/http/validation";

const fundSchema = z.object({
  amountNaira: z.number().positive().max(10_000_000), // real bounds come from admin settings
});

export async function POST(req: Request) {
  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json({ error: "Your session has expired. Please sign in again." }, { status: 401 });
  }

  const rate = await checkRateLimit(`wallet-fund:${session.user.id}`, 5, 60);
  if (!rate.allowed) {
    return NextResponse.json({ error: "Too many funding attempts. Please slow down." }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  const parsed = fundSchema.safeParse(body);
  if (!parsed.success) {
    return validationResponse(parsed.error);
  }

  if (!session.user.email) {
    return NextResponse.json({ error: "Add an email address to your profile before funding your wallet." }, { status: 400 });
  }

  // One unfinished top-up at a time: send the customer back to it instead of starting another.
  const open = await getOpenFunding(session.user.id);
  if (open) {
    return NextResponse.json(
      { error: "You have an unfinished top-up. Continue it or cancel it first.", pending: open },
      { status: 409 }
    );
  }

  try {
    const result = await initiateWalletFunding({
      userId: session.user.id,
      email: session.user.email,
      amountKobo: Math.round(parsed.data.amountNaira * 100),
      callbackUrl: `${env.NEXT_PUBLIC_APP_URL}/wallet/fund/callback`,
    });

    return NextResponse.json(result);
  } catch (err) {
    console.error("[wallet-fund] failed to initiate", err);
    return NextResponse.json(
      { error: "We couldn't start your payment just now. You have not been charged. Please try again in a moment." },
      { status: 502 }
    );
  }
}
