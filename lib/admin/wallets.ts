import { and, asc, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/lib/db";
import { businesses, profiles, users, wallets } from "@/lib/db/schema";

export const WALLET_FILTERS = ["USER", "BUSINESS", "FROZEN", "ALL"] as const;
export const WALLET_SORTS = ["balance_desc", "balance_asc", "newest"] as const;
export type WalletFilter = (typeof WALLET_FILTERS)[number];
export type WalletSort = (typeof WALLET_SORTS)[number];

export function parseFilter(v: string | null | undefined): WalletFilter {
  return (WALLET_FILTERS as readonly string[]).includes(v ?? "") ? (v as WalletFilter) : "USER";
}
export function parseSort(v: string | null | undefined): WalletSort {
  return (WALLET_SORTS as readonly string[]).includes(v ?? "") ? (v as WalletSort) : "balance_desc";
}

export interface WalletRow {
  id: string;
  ownerType: "USER" | "BUSINESS";
  ownerId: string;
  name: string;
  detail: string | null;
  balanceKobo: number;
  reservedKobo: number;
  isFrozen: boolean;
}

function filterClause(filter: WalletFilter): SQL | undefined {
  if (filter === "USER") return eq(wallets.ownerType, "USER");
  if (filter === "BUSINESS") return eq(wallets.ownerType, "BUSINESS");
  if (filter === "FROZEN") return eq(wallets.isFrozen, true);
  return undefined;
}

export async function listWallets(params: { q?: string; filter: WalletFilter; sort: WalletSort; limit: number; offset: number }) {
  const q = params.q?.trim();
  const search = q
    ? or(
        ilike(users.email, `%${q}%`),
        ilike(users.phoneNumber, `%${q}%`),
        sql`concat_ws(' ', ${profiles.firstName}, ${profiles.lastName}) ilike ${`%${q}%`}`,
        ilike(businesses.name, `%${q}%`)
      )
    : undefined;

  const order =
    params.sort === "balance_asc"
      ? [asc(wallets.balanceKobo), asc(wallets.id)]
      : params.sort === "newest"
        ? [desc(wallets.createdAt), desc(wallets.id)]
        : [desc(wallets.balanceKobo), desc(wallets.id)];

  // +1 row so the caller can tell whether another page exists.
  const rows = await db
    .select({
      id: wallets.id,
      ownerType: wallets.ownerType,
      ownerId: wallets.ownerId,
      balanceKobo: wallets.balanceKobo,
      reservedKobo: wallets.reservedKobo,
      isFrozen: wallets.isFrozen,
      email: users.email,
      phone: users.phoneNumber,
      firstName: profiles.firstName,
      lastName: profiles.lastName,
      businessName: businesses.name,
    })
    .from(wallets)
    .leftJoin(users, and(eq(wallets.ownerType, "USER"), eq(users.id, wallets.ownerId)))
    .leftJoin(profiles, eq(profiles.userId, users.id))
    .leftJoin(businesses, and(eq(wallets.ownerType, "BUSINESS"), eq(businesses.id, wallets.ownerId)))
    .where(and(filterClause(params.filter), search))
    .orderBy(...order)
    .limit(params.limit + 1)
    .offset(params.offset);

  return rows.map<WalletRow>((r) => {
    const person = `${r.firstName ?? ""} ${r.lastName ?? ""}`.trim();
    return {
      id: r.id,
      ownerType: r.ownerType,
      ownerId: r.ownerId,
      name: r.ownerType === "BUSINESS" ? (r.businessName ?? "Unknown business") : person || r.email || "Unknown user",
      detail: r.ownerType === "BUSINESS" ? "Business wallet" : person ? (r.email ?? r.phone) : r.phone,
      balanceKobo: r.balanceKobo,
      reservedKobo: r.reservedKobo,
      isFrozen: r.isFrozen,
    };
  });
}

/** Totals across ALL wallets of each kind, regardless of the page being viewed. */
export async function walletSummary() {
  const [row] = await db
    .select({
      userKobo: sql<number>`coalesce(sum(${wallets.balanceKobo}) filter (where ${wallets.ownerType} = 'USER'), 0)::float8`,
      userCount: sql<number>`count(*) filter (where ${wallets.ownerType} = 'USER')::int`,
      userFunded: sql<number>`count(*) filter (where ${wallets.ownerType} = 'USER' and ${wallets.balanceKobo} > 0)::int`,
      businessKobo: sql<number>`coalesce(sum(${wallets.balanceKobo}) filter (where ${wallets.ownerType} = 'BUSINESS'), 0)::float8`,
      businessCount: sql<number>`count(*) filter (where ${wallets.ownerType} = 'BUSINESS')::int`,
      reservedKobo: sql<number>`coalesce(sum(${wallets.reservedKobo}), 0)::float8`,
      frozenCount: sql<number>`count(*) filter (where ${wallets.isFrozen})::int`,
    })
    .from(wallets);
  return row!;
}
