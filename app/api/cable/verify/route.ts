import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSession } from "@/lib/auth/session";
import { getProviderForService } from "@/lib/providers/router";
import { ProviderValidationError } from "@/lib/providers/errors";
import { checkRateLimit } from "@/lib/rate-limit/limiter";

const schema = z.object({
  cableProvider: z.enum(["DSTV", "GOTV", "STARTIMES"]),
  smartcardNumber: z.string().min(8).max(12),
});

export async function POST(req: Request) {
  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json({ error: "You must be signed in" }, { status: 401 });
  }

  const rate = await checkRateLimit(`cable-verify:${session.user.id}`, 20, 60);
  if (!rate.allowed) return NextResponse.json({ error: "Too many attempts. Please slow down." }, { status: 429 });

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 422 });

  try {
    const provider = getProviderForService("CABLE");
    const result = await provider.verifyCableCustomer(parsed.data);
    return NextResponse.json({ customerName: result.customerName });
  } catch (err) {
    if (err instanceof ProviderValidationError) {
      return NextResponse.json({ error: err.message, unsupported: true }, { status: 422 });
    }
    console.error("[cable-verify] failed", err);
    return NextResponse.json({ error: "Couldn't verify this smartcard right now." }, { status: 502 });
  }
}
