import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSession } from "@/lib/auth/session";
import { initiateWalletFunding } from "@/lib/payments/service";
import { checkRateLimit } from "@/lib/rate-limit/limiter";
import { env } from "@/lib/env";
import { validationResponse } from "@/lib/http/validation";

const fundSchema = z.object({
  amountNaira: z.number().positive().max(10_000_000), // real bounds come from admin settings
  // The mobile app opens checkout in an in-app browser sheet and needs the callback to hand back to the app.
  client: z.enum(["web", "mobile"]).optional(),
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

  try {
    const result = await initiateWalletFunding({
      userId: session.user.id,
      email: session.user.email,
      amountKobo: Math.round(parsed.data.amountNaira * 100),
      callbackUrl:
        parsed.data.client === "mobile"
          ? `${env.NEXT_PUBLIC_APP_URL}/wallet/fund/callback?app=1`
          : `${env.NEXT_PUBLIC_APP_URL}/wallet/fund/callback`,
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
