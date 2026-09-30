import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSession } from "@/lib/auth/session";
import { initiateWalletFunding } from "@/lib/payments/service";
import { checkRateLimit } from "@/lib/rate-limit/limiter";
import { env } from "@/lib/env";

const fundSchema = z.object({
  amountNaira: z.number().positive().max(10_000_000), // real bounds come from admin settings
});

export async function POST(req: Request) {
  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json({ error: "You must be signed in" }, { status: 401 });
  }

  const rate = await checkRateLimit(`wallet-fund:${session.user.id}`, 5, 60);
  if (!rate.allowed) {
    return NextResponse.json({ error: "Too many funding attempts. Please slow down." }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  const parsed = fundSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input", details: parsed.error.flatten().fieldErrors }, { status: 422 });
  }

  if (!session.user.email) {
    return NextResponse.json({ error: "Your account has no email on file" }, { status: 400 });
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
      { error: err instanceof Error ? err.message : "Could not start wallet funding right now" },
      { status: 502 }
    );
  }
}
