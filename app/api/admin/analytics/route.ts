import { NextResponse } from "next/server";
import { and, eq, gte, inArray, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { apiUsage, giveaways, refunds, transactions } from "@/lib/db/schema";
import { withAdminAuth } from "@/lib/auth/admin-route-helper";

export const dynamic = "force-dynamic";

const RANGE_DAYS: Record<string, number | null> = { today: 0, "7d": 7, "30d": 30, "90d": 90, all: null };

export const GET = withAdminAuth("VIEW_ALL_TRANSACTIONS", async (req) => {
  const url = new URL(req.url);
  const rangeParam = url.searchParams.get("range") ?? "7d";
  const fromParam = url.searchParams.get("from");
  const toParam = url.searchParams.get("to");

  let since: Date;
  if (fromParam) {
    since = new Date(fromParam);
  } else {
    // "all" maps to null on purpose (no lower bound). Only unknown keys fall back to 7 days.
    const days = rangeParam in RANGE_DAYS ? RANGE_DAYS[rangeParam] ?? null : 7;
    since = days === null ? new Date(0) : new Date(Date.now() - days * 24 * 60 * 60_000);
    if (rangeParam === "today") since.setHours(0, 0, 0, 0);
  }
  const until = toParam ? new Date(toParam) : null;

  const txnWhere = until
    ? and(gte(transactions.createdAt, since), sql`${transactions.createdAt} <= ${until}`)
    : gte(transactions.createdAt, since);

  // Devices count successful purchases only. Buyers are distinct users, so one person on two devices counts in both.
  const successWhere = and(txnWhere, eq(transactions.status, "SUCCESS"));

  const [byStatus, byType, moneyRow, fundingRow, refundRow, giveawayRow, apiRow, channelRows, audienceRow, serviceRows] = await Promise.all([
    db
      .select({ status: transactions.status, count: sql<number>`count(*)::int` })
      .from(transactions)
      .where(txnWhere)
      .groupBy(transactions.status),
    db
      .select({ type: transactions.type, count: sql<number>`count(*)::int`, amountKobo: sql<number>`coalesce(sum(${transactions.amountKobo}), 0)::int` })
      .from(transactions)
      .where(txnWhere)
      .groupBy(transactions.type),
    db
      .select({
        revenueKobo: sql<number>`coalesce(sum(${transactions.amountKobo}) filter (where ${transactions.status} = 'SUCCESS'), 0)::int`,
        providerCostKobo: sql<number>`coalesce(sum(${transactions.providerCostKobo}) filter (where ${transactions.status} = 'SUCCESS'), 0)::int`,
        profitKobo: sql<number>`coalesce(sum(${transactions.profitKobo}) filter (where ${transactions.status} = 'SUCCESS'), 0)::int`,
        activeUsers: sql<number>`count(distinct ${transactions.userId})::int`,
      })
      .from(transactions)
      .where(txnWhere),
    db
      .select({ totalKobo: sql<number>`coalesce(sum(${transactions.amountKobo}), 0)::int`, count: sql<number>`count(*)::int` })
      .from(transactions)
      .where(and(txnWhere, eq(transactions.type, "WALLET_FUNDING"), eq(transactions.status, "SUCCESS"))),
    db
      .select({ totalKobo: sql<number>`coalesce(sum(${refunds.amountKobo}), 0)::int`, count: sql<number>`count(*)::int` })
      .from(refunds)
      .where(and(gte(refunds.createdAt, since), eq(refunds.status, "PROCESSED"))),
    db
      .select({ count: sql<number>`count(*)::int`, recipients: sql<number>`coalesce(sum(${giveaways.recipientCount}), 0)::int` })
      .from(giveaways)
      .where(gte(giveaways.createdAt, since)),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(apiUsage)
      .where(gte(apiUsage.createdAt, since)),
    db
      .select({
        channel: sql<string>`coalesce(${transactions.channel}, 'UNKNOWN')`,
        buyers: sql<number>`count(distinct ${transactions.userId})::int`,
        orders: sql<number>`count(*)::int`,
      })
      .from(transactions)
      .where(successWhere)
      .groupBy(sql`coalesce(${transactions.channel}, 'UNKNOWN')`),
    db
      .select({
        buyers: sql<number>`count(distinct ${transactions.userId})::int`,
        appBuyers: sql<number>`count(distinct ${transactions.userId}) filter (where ${transactions.channel} in ('ANDROID_APP','IOS_APP'))::int`,
        webBuyers: sql<number>`count(distinct ${transactions.userId}) filter (where ${transactions.channel} in ('ANDROID_WEB','IPHONE_WEB','DESKTOP_WEB'))::int`,
        iphoneBuyers: sql<number>`count(distinct ${transactions.userId}) filter (where ${transactions.channel} in ('IOS_APP','IPHONE_WEB'))::int`,
      })
      .from(transactions)
      .where(successWhere),
    // Service and network for the four purchase types. The network is the first part of the service
    // name: MTN_AIRTIME, MTN_DATA, DSTV_<product> (cable provider), IKEDC_PREPAID (electricity disco).
    db
      .select({
        type: transactions.type,
        network: sql<string>`coalesce(split_part(${transactions.service}, '_', 1), 'UNKNOWN')`,
        amountKobo: sql<number>`coalesce(sum(${transactions.amountKobo}), 0)::int`,
        orders: sql<number>`count(*)::int`,
        appOrders: sql<number>`count(*) filter (where ${transactions.channel} in ('ANDROID_APP','IOS_APP'))::int`,
        appBuyers: sql<number>`count(distinct ${transactions.userId}) filter (where ${transactions.channel} in ('ANDROID_APP','IOS_APP'))::int`,
        webOrders: sql<number>`count(*) filter (where ${transactions.channel} in ('ANDROID_WEB','IPHONE_WEB','DESKTOP_WEB'))::int`,
        webBuyers: sql<number>`count(distinct ${transactions.userId}) filter (where ${transactions.channel} in ('ANDROID_WEB','IPHONE_WEB','DESKTOP_WEB'))::int`,
      })
      .from(transactions)
      .where(and(successWhere, inArray(transactions.type, ["AIRTIME", "DATA", "CABLE", "ELECTRICITY"])))
      .groupBy(transactions.type, sql`coalesce(split_part(${transactions.service}, '_', 1), 'UNKNOWN')`),
  ]);

  return NextResponse.json({
    range: { since: since.toISOString(), until: until?.toISOString() ?? null },
    transactionsByStatus: byStatus,
    transactionsByType: byType,
    revenueKobo: moneyRow[0]?.revenueKobo ?? 0,
    providerCostKobo: moneyRow[0]?.providerCostKobo ?? 0,
    grossProfitKobo: moneyRow[0]?.profitKobo ?? 0,
    activeUsers: moneyRow[0]?.activeUsers ?? 0,
    walletFunding: { totalKobo: fundingRow[0]?.totalKobo ?? 0, count: fundingRow[0]?.count ?? 0 },
    refunds: { totalKobo: refundRow[0]?.totalKobo ?? 0, count: refundRow[0]?.count ?? 0 },
    giveaways: { count: giveawayRow[0]?.count ?? 0, recipients: giveawayRow[0]?.recipients ?? 0 },
    apiRequests: apiRow[0]?.count ?? 0,
    devices: {
      audience: {
        buyers: audienceRow[0]?.buyers ?? 0,
        appBuyers: audienceRow[0]?.appBuyers ?? 0,
        webBuyers: audienceRow[0]?.webBuyers ?? 0,
        iphoneBuyers: audienceRow[0]?.iphoneBuyers ?? 0,
      },
      byServiceNetwork: serviceRows
        .map((r) => ({
          type: r.type,
          network: r.network,
          amountKobo: r.amountKobo,
          orders: r.orders,
          appOrders: r.appOrders,
          appBuyers: r.appBuyers,
          webOrders: r.webOrders,
          webBuyers: r.webBuyers,
          otherOrders: r.orders - r.appOrders - r.webOrders,
        }))
        .sort((a, b) => b.orders - a.orders),
      byChannel: channelRows
        .map((r) => ({ channel: r.channel, buyers: r.buyers, orders: r.orders }))
        .sort((a, b) => b.orders - a.orders),
    },
  });
});
