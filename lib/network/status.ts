import { and, gte, inArray, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { transactions } from "@/lib/db/schema";
import { TtlCache } from "@/lib/cache/ttl-cache";

export const NETWORKS = ["MTN", "AIRTEL", "GLO", "9MOBILE"] as const;
export type Network = (typeof NETWORKS)[number];

export type NetworkStatus = {
  network: Network;
  /** "SLOW" when recent airtime and data purchases on this network are failing more than usual. Otherwise "OK". */
  status: "OK" | "SLOW";
  /** Share of recent purchases that went through, 0 to 100. Null when there were too few purchases to judge. */
  successPct: number | null;
  /** Purchases that finished (succeeded or failed) in the window. */
  sample: number;
};

const WINDOW_MS = 60 * 60 * 1000;
/** Below this many finished purchases in the window, a rate is noise, so the network is shown as OK. */
const MIN_SAMPLE = 10;
/** Below this success rate, a network is shown as SLOW. */
const SLOW_BELOW_PCT = 85;

const cache = new TtlCache<NetworkStatus[]>(60_000); // one minute: cheap for the database, fresh enough for customers

async function computeNetworkStatus(now: Date): Promise<NetworkStatus[]> {
  const since = new Date(now.getTime() - WINDOW_MS);
  const rows = await db
    .select({
      service: transactions.service,
      status: transactions.status,
      count: sql<number>`count(*)::int`,
    })
    .from(transactions)
    .where(
      and(
        inArray(transactions.type, ["AIRTIME", "DATA"]),
        inArray(transactions.status, ["SUCCESS", "FAILED", "REFUNDED"]),
        gte(transactions.createdAt, since)
      )
    )
    .groupBy(transactions.service, transactions.status);

  const totals = new Map<Network, { ok: number; failed: number }>(NETWORKS.map((n) => [n, { ok: 0, failed: 0 }]));
  for (const row of rows) {
    const network = NETWORKS.find((n) => row.service?.startsWith(`${n}_`));
    if (!network) continue;
    const t = totals.get(network);
    if (!t) continue;
    if (row.status === "SUCCESS") t.ok += row.count;
    else t.failed += row.count;
  }

  return NETWORKS.map((network) => {
    const t = totals.get(network) ?? { ok: 0, failed: 0 };
    const sample = t.ok + t.failed;
    if (sample < MIN_SAMPLE) return { network, status: "OK", successPct: null, sample };
    const successPct = Math.round((t.ok / sample) * 100);
    return { network, status: successPct < SLOW_BELOW_PCT ? "SLOW" : "OK", successPct, sample };
  });
}

/** Per-network health from the last hour of airtime and data purchases. Cached for a minute. */
export function getNetworkStatus(now: Date = new Date()): Promise<NetworkStatus[]> {
  return cache.getOrLoad("network-status", () => computeNetworkStatus(now));
}
