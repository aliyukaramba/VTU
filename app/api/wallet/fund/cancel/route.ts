import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSession } from "@/lib/auth/session";
import { cancelOpenFunding } from "@/lib/payments/service";

export const dynamic = "force-dynamic";

const schema = z.object({ internalReference: z.string().min(1).max(100) });

/** Cancels an unfinished top-up. Nothing is charged; a payment already made is still credited by verification. */
export async function POST(req: Request) {
  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json({ error: "Your session has expired. Please sign in again." }, { status: 401 });
  }
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "We couldn't find that top-up." }, { status: 422 });

  const cancelled = await cancelOpenFunding(session.user.id, parsed.data.internalReference);
  if (!cancelled) return NextResponse.json({ error: "This top-up can't be cancelled any more." }, { status: 409 });
  return NextResponse.json({ ok: true });
}
