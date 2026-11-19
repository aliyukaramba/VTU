import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { requireSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { giveaways } from "@/lib/db/schema";
import { processGiveawayBatch } from "@/lib/giveaway/process";

/**
 * A batch can make MAX_CONCURRENT_PROVIDER_REQUESTS provider calls
 * concurrently, but they're not all instant — 60s gives real headroom
 * over Vercel's un-configured default without assuming a specific plan
 * tier. Raise this if your plan/config supports a higher maxDuration
 * and batches are still timing out under real provider latency.
 */
export const maxDuration = 60;

/**
 * Idempotent and safe to call repeatedly / concurrently (see
 * claimBatch's SKIP LOCKED in lib/giveaway/process.ts). The client UI
 * (spec §40) is expected to call this once right after creation, then
 * poll it every couple of seconds while `remainingPending > 0`.
 */
export async function POST(_req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json({ error: "Your session has expired. Please sign in again." }, { status: 401 });
  }

  const giveaway = await db.query.giveaways.findFirst({ where: eq(giveaways.id, params.id) });
  if (!giveaway) {
    return NextResponse.json({ error: "We couldn't find that Giveaway." }, { status: 404 });
  }
  if (giveaway.userId !== session.user.id) {
    return NextResponse.json({ error: "We couldn't find that." }, { status: 404 }); // 404, not 403 — don't confirm existence to non-owners
  }

  try {
    const result = await processGiveawayBatch(params.id);
    return NextResponse.json(result);
  } catch (err) {
    console.error("[giveaway-process] failed", err);
    return NextResponse.json({ error: "We couldn't send this batch just now. It will keep going shortly." }, { status: 500 });
  }
}
