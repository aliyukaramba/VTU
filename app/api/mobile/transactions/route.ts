import { NextResponse } from "next/server";
import { z } from "zod";
import { and, desc, eq, ilike, lt, or } from "drizzle-orm";
import { db } from "@/lib/db";
import { transactions } from "@/lib/db/schema";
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

  const rows = await db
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

  const hasMore = rows.length > limit;
  const data = hasMore ? rows.slice(0, limit) : rows;
  const nextCursor = hasMore ? data[data.length - 1]!.id : null;

  return NextResponse.json({ data, nextCursor }, { headers: { "Cache-Control": "no-store" } });
}, "mobile-transactions");
