import { and, count, desc, eq, gte, ilike, lt, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/lib/db";
import { businesses, profiles, transactions, users } from "@/lib/db/schema";

export const TX_STATUSES = ["PENDING", "PROCESSING", "SUCCESS", "FAILED", "PENDING_RECONCILIATION", "REFUNDED", "CANCELLED"] as const;
export const TX_TYPES = ["DATA", "AIRTIME", "ELECTRICITY", "CABLE", "GIVEAWAY", "WALLET_FUNDING", "REFUND"] as const;
export type TxStatus = (typeof TX_STATUSES)[number];
export type TxType = (typeof TX_TYPES)[number];

/** Most rows one CSV export will contain. Bigger ranges must be narrowed so a request can't exhaust the server. */
export const EXPORT_LIMIT = 20_000;

export interface TxFilters {
  q?: string;
  status?: TxStatus;
  type?: TxType;
  /** inclusive, "YYYY-MM-DD" in Lagos time */
  from?: string;
  to?: string;
}

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const LAGOS_OFFSET_MS = 60 * 60_000; // UTC+1, no daylight saving

/** Midnight at the start of this calendar day in Lagos, as a real instant. */
export function lagosDayStart(day: string): Date | null {
  if (!DAY_RE.test(day)) return null;
  const utcMidnight = new Date(`${day}T00:00:00Z`);
  if (Number.isNaN(utcMidnight.getTime()) || utcMidnight.toISOString().slice(0, 10) !== day) return null;
  return new Date(utcMidnight.getTime() - LAGOS_OFFSET_MS);
}

/** First instant AFTER this Lagos day, so "to 5 Oct" includes all of 5 Oct. */
export function lagosDayEndExclusive(day: string): Date | null {
  const start = lagosDayStart(day);
  return start ? new Date(start.getTime() + 24 * 60 * 60_000) : null;
}

/** Reads filters from a URL's query string, silently dropping anything that isn't valid. */
export function parseTxFilters(params: URLSearchParams | Record<string, string | undefined>): TxFilters {
  const get = (k: string) => (params instanceof URLSearchParams ? params.get(k) : params[k]) ?? undefined;
  const q = get("q")?.trim().slice(0, 100);
  const status = get("status");
  const type = get("type");
  const from = get("from");
  const to = get("to");
  return {
    q: q || undefined,
    status: (TX_STATUSES as readonly string[]).includes(status ?? "") ? (status as TxStatus) : undefined,
    type: (TX_TYPES as readonly string[]).includes(type ?? "") ? (type as TxType) : undefined,
    from: from && lagosDayStart(from) ? from : undefined,
    to: to && lagosDayStart(to) ? to : undefined,
  };
}

/** Rebuilds a query string from filters (only the ones that are set). */
export function txFiltersToQuery(f: TxFilters, extra: Record<string, string> = {}): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries({ q: f.q, status: f.status, type: f.type, from: f.from, to: f.to, ...extra })) {
    if (v) p.set(k, v);
  }
  return p.toString();
}

/** Stops a typed % or _ from acting as a wildcard in LIKE. */
export function escapeLike(input: string): string {
  return input.replace(/[\\%_]/g, (c) => `\\${c}`);
}

function conditions(f: TxFilters, joined: boolean): SQL | undefined {
  const parts: (SQL | undefined)[] = [];
  if (f.status) parts.push(eq(transactions.status, f.status));
  if (f.type) parts.push(eq(transactions.type, f.type));
  const from = f.from ? lagosDayStart(f.from) : null;
  const to = f.to ? lagosDayEndExclusive(f.to) : null;
  if (from) parts.push(gte(transactions.createdAt, from));
  if (to) parts.push(lt(transactions.createdAt, to));

  if (f.q) {
    const like = `%${escapeLike(f.q)}%`;
    const own = [ilike(transactions.clientReference, like), ilike(transactions.providerReference, like), ilike(transactions.id, like), ilike(transactions.service, like)];
    parts.push(
      or(
        ...own,
        ...(joined
          ? [
              ilike(users.email, like),
              ilike(users.phoneNumber, like),
              sql`concat_ws(' ', ${profiles.firstName}, ${profiles.lastName}) ilike ${like}`,
              ilike(businesses.name, like),
            ]
          : [])
      )
    );
  }
  return parts.length ? and(...parts) : undefined;
}

export interface TxRow {
  id: string;
  createdAt: Date;
  completedAt: string | null;
  type: TxType;
  service: string | null;
  status: TxStatus;
  amountKobo: number;
  providerCostKobo: number | null;
  profitKobo: number | null;
  clientReference: string;
  providerReference: string | null;
  email: string | null;
  phone: string | null;
  person: string;
  businessName: string | null;
}

function selectRows() {
  return db
    .select({
      id: transactions.id,
      createdAt: transactions.createdAt,
      completedAt: transactions.completedAt,
      type: transactions.type,
      service: transactions.service,
      status: transactions.status,
      amountKobo: transactions.amountKobo,
      providerCostKobo: transactions.providerCostKobo,
      profitKobo: transactions.profitKobo,
      clientReference: transactions.clientReference,
      providerReference: transactions.providerReference,
      email: users.email,
      phone: users.phoneNumber,
      firstName: profiles.firstName,
      lastName: profiles.lastName,
      businessName: businesses.name,
    })
    .from(transactions)
    .leftJoin(users, eq(users.id, transactions.userId))
    .leftJoin(profiles, eq(profiles.userId, transactions.userId))
    .leftJoin(businesses, eq(businesses.id, transactions.businessId));
}

function shape(r: Awaited<ReturnType<typeof selectRows>>[number]): TxRow {
  const { firstName, lastName, ...rest } = r;
  return { ...rest, person: `${firstName ?? ""} ${lastName ?? ""}`.trim() || r.email || "Unknown user" };
}

/** Newest first. Fetches one extra row so the caller can tell whether another page exists. */
export async function listTransactionRows(f: TxFilters, opts: { limit: number; offset: number }): Promise<TxRow[]> {
  const rows = await selectRows()
    .where(conditions(f, true))
    .orderBy(desc(transactions.createdAt), desc(transactions.id))
    .limit(opts.limit + 1)
    .offset(opts.offset);
  return rows.map(shape);
}

export async function countTransactions(f: TxFilters): Promise<number> {
  // Without a text search the joins are unnecessary, which keeps the count fast on a big table.
  const base = f.q
    ? db
        .select({ n: count() })
        .from(transactions)
        .leftJoin(users, eq(users.id, transactions.userId))
        .leftJoin(profiles, eq(profiles.userId, transactions.userId))
        .leftJoin(businesses, eq(businesses.id, transactions.businessId))
    : db.select({ n: count() }).from(transactions);
  const [row] = await base.where(conditions(f, !!f.q));
  return row?.n ?? 0;
}

export async function exportTransactionRows(f: TxFilters): Promise<TxRow[]> {
  const rows = await selectRows().where(conditions(f, true)).orderBy(desc(transactions.createdAt), desc(transactions.id)).limit(EXPORT_LIMIT);
  return rows.map(shape);
}

/* ---------------- CSV ---------------- */

/**
 * One CSV cell. Quotes anything with a comma, quote or newline, and defuses
 * spreadsheet formulas: a cell starting with = + - @ (or a tab/CR) would be
 * EXECUTED by Excel or Sheets, and names, references and services are text a
 * customer controls. A leading apostrophe makes it plain text.
 */
export function csvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  let text = String(value);
  // Plain numbers (including a negative profit like -50.00) are safe and must stay numeric.
  const isPlainNumber = /^-?\d+(\.\d+)?$/.test(text);
  if (typeof value === "string" && !isPlainNumber && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

const naira = (kobo: number | null) => (kobo === null ? "" : (kobo / 100).toFixed(2));

const lagosStamp = (d: Date | string | null) =>
  d ? new Date(d).toLocaleString("en-GB", { timeZone: "Africa/Lagos", hour12: false, dateStyle: "short", timeStyle: "medium" }).replace(",", "") : "";

export const CSV_HEADERS = [
  "Date (Lagos)",
  "Completed (Lagos)",
  "Reference",
  "Provider reference",
  "Type",
  "Service",
  "Status",
  "Amount (NGN)",
  "Provider cost (NGN)",
  "Profit (NGN)",
  "Customer",
  "Email",
  "Phone",
  "Business",
  "Transaction ID",
] as const;

export function transactionsToCsv(rows: TxRow[]): string {
  const lines = [CSV_HEADERS.map(csvCell).join(",")];
  for (const r of rows) {
    lines.push(
      [
        lagosStamp(r.createdAt),
        lagosStamp(r.completedAt),
        r.clientReference,
        r.providerReference,
        r.type,
        r.service,
        r.status,
        naira(r.amountKobo),
        naira(r.providerCostKobo),
        naira(r.profitKobo),
        r.person,
        r.email,
        r.phone,
        r.businessName,
        r.id,
      ]
        .map((v) => csvCell(v as string | null))
        .join(",")
    );
  }
  // BOM so Excel opens non-ASCII names correctly; CRLF is what spreadsheet tools expect.
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}
