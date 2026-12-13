import { NextResponse } from "next/server";
import { z } from "zod";
import { and, desc, eq, ilike, inArray, lt, or } from "drizzle-orm";
import { db } from "@/lib/db";
import { payments, transactions } from "@/lib/db/schema";
import { userRoute, HttpError } from "@/lib/http/user-route";
import { validationResponse } from "@/lib/http/validation";

export const dynamic = "force-dynamic";

const TYPES = ["DATA", "AIRTIME", "ELECTRICITY", "CABLE", "GIVEAWAY", "WALLET_FUNDING", "REFUND"] as const;
const STATUSES = ["PENDING", "PROCESSING", "SUCCESS", "FAILED", "PENDING_RECONCILIATION", "REFUNDED", "CANCELLED"] as const;

const querySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  cursor: z.string().max(64).optional(),
  type: z.enum(TYPES).optional(),
  status: z.enum(STATUSES).optional(),
  q: z.string().trim().max(60).optional(),
});

// Wallet top-ups live in `payments`, not `transactions`. Their gateway statuses map onto the app's statuses.
const FUNDING_STATUS = { PENDING: "PENDING", SUCCESS: "SUCCESS", FAILED: "FAILED" } as const;
type FundingStatus = keyof typeof FUNDING_STATUS;

/** Escapes LIKE wildcards so a search for "50%" matches literally. */
const likePattern = (term: string) => `%${term.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

/**
 * Keyset pagination on the transaction ULID. ULIDs sort by creation time, so
 * "id < cursor" in descending order returns the next page with no duplicates or gaps.
 * The cursor is opaque to the client.
 */
export const GET = userRoute(async (req, session) => {
  const params = Object.fromEntries(new URL(req.url).searchParams.entries());
  const parsed = querySchema.safeParse(params);
  if (!parsed.success) return validationResponse(parsed.error);
  const { limit, cursor, type, status, q } = parsed.data;

  const conditions = [eq(transactions.userId, session.user.id)];
  // Top-ups have no free-text service name, so a search or a non-funding type leaves them out.
  let includeFunding = !q && (!type || type === "WALLET_FUNDING");
  const fundingStatuses = (Object.keys(FUNDING_STATUS) as FundingStatus[]).filter((k) => !status || FUNDING_STATUS[k] === status);
  if (fundingStatuses.length === 0) includeFunding = false;
  if (type) conditions.push(eq(transactions.type, type));
  if (status) conditions.push(eq(transactions.status, status));
  if (q) {
    const pattern = likePattern(q);
    const search = or(ilike(transactions.service, pattern), ilike(transactions.clientReference, pattern));
    if (search) conditions.push(search);
  }
  if (cursor) {
    if (!/^[0-9A-HJKMNP-TV-Z]{26}$/.test(cursor)) throw new HttpError("That page link has expired. Start again from the first page.", 422);
    conditions.push(lt(transactions.id, cursor));
  }

  const txnRows = await db
    .select({
      id: transactions.id,
      type: transactions.type,
      service: transactions.service,
      status: transactions.status,
      amountKobo: transactions.amountKobo,
      currency: transactions.currency,
      clientReference: transactions.clientReference,
      createdAt: transactions.createdAt,
      completedAt: transactions.completedAt,
    })
    .from(transactions)
    .where(and(...conditions))
    .orderBy(desc(transactions.id))
    .limit(limit + 1);

  const fundingRows = includeFunding
    ? await db
        .select({
          id: payments.id,
          status: payments.status,
          amountKobo: payments.amountKobo,
          currency: payments.currency,
          internalReference: payments.internalReference,
          createdAt: payments.createdAt,
        })
        .from(payments)
        .where(
          and(
            eq(payments.userId, session.user.id),
            inArray(payments.status, fundingStatuses),
            ...(cursor ? [lt(payments.id, cursor)] : [])
          )
        )
        .orderBy(desc(payments.id))
        .limit(limit + 1)
    : [];

  // Both lists are newest-first by ULID, so merging them keeps the keyset cursor correct.
  const merged = [
    ...txnRows,
    ...fundingRows.map((p) => ({
      id: p.id,
      type: "WALLET_FUNDING" as const,
      service: "Wallet funding",
      status: FUNDING_STATUS[p.status as FundingStatus],
      amountKobo: p.amountKobo,
      currency: p.currency,
      clientReference: p.internalReference,
      createdAt: p.createdAt,
      completedAt: null,
    })),
  ].sort((a, b) => (a.id < b.id ? 1 : a.id > b.id ? -1 : 0));

  const hasMore = merged.length > limit;
  const data = hasMore ? merged.slice(0, limit) : merged;
  const nextCursor = hasMore ? data[data.length - 1]!.id : null;

  return NextResponse.json({ data, nextCursor }, { headers: { "Cache-Control": "no-store" } });
}, "mobile-transactions");
