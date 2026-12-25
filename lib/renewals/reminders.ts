import { and, desc, eq, gte, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { notifications, transactions } from "@/lib/db/schema";
import { notifyUser } from "@/lib/notifications/service";

/** A user is reminded this many days after their latest purchase for a meter or smartcard. */
export const RENEWAL_AFTER_DAYS = 28;
/** Only purchases from this many days back are considered, so old, unused meters are not reminded forever. */
const LOOKBACK_DAYS = 60;
const DAY_MS = 86_400_000;

export type Renewable = {
  kind: "ELECTRICITY" | "CABLE";
  /** Full meter or smartcard number. Only ever returned to its owner. */
  reference: string;
  lastTransactionId: string;
  lastPurchasedAt: Date;
  lastAmountKobo: number;
  /** The purchase fields needed to buy again. */
  details: Record<string, unknown>;
  userId: string;
};

type Row = {
  id: string;
  userId: string;
  type: string;
  metadata: Record<string, unknown> | null;
  amountKobo: number;
  createdAt: Date;
};

function toRenewable(row: Row): Renewable | null {
  const m = row.metadata ?? {};
  const base = { lastTransactionId: row.id, lastPurchasedAt: row.createdAt, lastAmountKobo: row.amountKobo, userId: row.userId };
  if (row.type === "ELECTRICITY" && typeof m.meterNumber === "string") {
    return {
      ...base,
      kind: "ELECTRICITY",
      reference: m.meterNumber,
      details: { discoCode: m.discoCode, meterType: m.meterType, meterNumber: m.meterNumber },
    };
  }
  if (row.type === "CABLE" && typeof m.smartcardNumber === "string") {
    return {
      ...base,
      kind: "CABLE",
      reference: m.smartcardNumber,
      details: { cableProvider: m.cableProvider, serviceProductId: m.serviceProductId, smartcardNumber: m.smartcardNumber },
    };
  }
  return null;
}

/** Latest successful purchase per meter or smartcard, for every user, within the lookback window. */
async function latestRenewablesForAll(now: Date): Promise<Renewable[]> {
  const since = new Date(now.getTime() - LOOKBACK_DAYS * DAY_MS);
  const rows = await db
    .select({
      id: transactions.id,
      userId: transactions.userId,
      type: transactions.type,
      metadata: transactions.metadata,
      amountKobo: transactions.amountKobo,
      createdAt: transactions.createdAt,
    })
    .from(transactions)
    .where(
      and(
        inArray(transactions.type, ["ELECTRICITY", "CABLE"]),
        eq(transactions.status, "SUCCESS"),
        gte(transactions.createdAt, since)
      )
    )
    .orderBy(desc(transactions.createdAt))
    .limit(5000);

  const seen = new Set<string>();
  const out: Renewable[] = [];
  for (const row of rows) {
    const r = toRenewable(row as Row);
    if (!r) continue;
    const key = `${r.userId}:${r.kind}:${r.reference}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(r);
  }
  return out;
}

/** The latest purchase per meter or smartcard for one user. Used by the app's "Buy again" list. */
export async function latestRenewablesForUser(userId: string, now: Date = new Date()): Promise<Renewable[]> {
  const all = await latestRenewablesForAll(now);
  return all.filter((r) => r.userId === userId);
}

function maskReference(ref: string): string {
  return ref.length > 4 ? `••••${ref.slice(-4)}` : ref;
}

function formatDate(d: Date): string {
  return d.toLocaleDateString("en-NG", { day: "numeric", month: "short", timeZone: "Africa/Lagos" });
}

/**
 * Sends one reminder per purchase, RENEWAL_AFTER_DAYS after it was made. Each purchase is
 * reminded once, because the reminder records its transaction id. A new purchase starts a new cycle.
 */
export async function sendRenewalReminders(now: Date = new Date()): Promise<{ sent: number }> {
  const dueBefore = new Date(now.getTime() - RENEWAL_AFTER_DAYS * DAY_MS);
  const since = new Date(now.getTime() - LOOKBACK_DAYS * DAY_MS);

  const alreadyReminded = new Set<string>();
  const sentRows = await db
    .select({ metadata: notifications.metadata })
    .from(notifications)
    .where(and(eq(notifications.channel, "IN_APP"), gte(notifications.createdAt, since)));
  for (const n of sentRows) {
    const m = n.metadata ?? {};
    if (m.kind === "RENEWAL" && typeof m.transactionId === "string") alreadyReminded.add(m.transactionId);
  }

  const due = (await latestRenewablesForAll(now)).filter(
    (r) => r.lastPurchasedAt <= dueBefore && !alreadyReminded.has(r.lastTransactionId)
  );

  let sent = 0;
  for (const r of due) {
    const what = r.kind === "ELECTRICITY" ? "electricity" : "cable TV";
    const title = `Time to renew your ${what}`;
    const body = `Your last ${what} purchase of ₦${(r.lastAmountKobo / 100).toLocaleString("en-NG")} for ${maskReference(r.reference)} was on ${formatDate(r.lastPurchasedAt)}. Open SC Data to buy again.`;
    await notifyUser(r.userId, title, body, { kind: "RENEWAL", transactionId: r.lastTransactionId, type: r.kind });
    sent++;
  }
  return { sent };
}
