import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { transactions } from "@/lib/db/schema";
import { customerFacingReason } from "@/lib/transactions/failure-reason";
import { describeService, recipientOf } from "@/lib/transactions/describe";
import { requireSession, UnauthenticatedError } from "@/lib/auth/session";
import { GENERIC_ERROR, SESSION_EXPIRED } from "@/lib/errors/friendly";

export const dynamic = "force-dynamic";

/**
 * One transaction the signed-in user owns. A missing row and someone else's row
 * both return 404, so IDs cannot be probed for existence.
 * `metadata` is deliberately not returned: it holds raw provider payloads.
 */
export async function GET(_req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  let session;
  try {
    session = await requireSession();
  } catch (err) {
    if (err instanceof UnauthenticatedError) return NextResponse.json({ error: SESSION_EXPIRED }, { status: 401 });
    throw err;
  }

  try {
    const txn = await db.query.transactions.findFirst({
      where: and(eq(transactions.id, params.id), eq(transactions.userId, session.user.id)),
    });
    if (!txn) return NextResponse.json({ error: "We couldn't find that transaction." }, { status: 404 });

    return NextResponse.json(
      {
        id: txn.id,
        type: txn.type,
        service: txn.service,
        status: txn.status,
        amountKobo: txn.amountKobo,
        currency: txn.currency,
        serviceName: describeService(txn.type, txn.service, txn.metadata as Record<string, unknown> | null),
        // Who the service was sent to: a phone number, meter number or smartcard number. Null when none.
        recipient: recipientOf(txn.type, txn.metadata as Record<string, unknown> | null),
        clientReference: txn.clientReference,
        providerReference: txn.providerReference,
        createdAt: txn.createdAt,
        completedAt: txn.completedAt,
        // Only a sanitised sentence from the provider; the raw metadata stays on the server.
        failureReason:
          txn.status === "FAILED" ? customerFacingReason((txn.metadata as Record<string, unknown> | null)?.providerMessage) : null,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("[mobile-transaction] unexpected error", err);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }
}
