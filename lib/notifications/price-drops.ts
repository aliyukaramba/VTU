import { and, desc, eq, gte, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { notifications, pricingRules, serviceProducts, transactions } from "@/lib/db/schema";
import { notifyUser } from "@/lib/notifications/service";

const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;
/** Only price changes made in the last two days count, so the first run does not alert on old changes. */
const RECENT_CHANGE_MS = 2 * DAY_MS;
/** Buyers of a product in this window are told about its price drop. */
const BUYER_WINDOW_MS = 60 * DAY_MS;
const MAX_ALERTS_PER_RUN = 500;

/**
 * Alerts recent buyers when the price a customer pays for a plan goes down. Each admin price change is a new
 * pricing rule row, so a drop is the active consumer price being lower than the one before it. Each drop is
 * announced once. Sent as a push and an in-app notification to customers who bought that product recently.
 */
export async function sendPriceDropAlerts(now: Date = new Date()): Promise<{ sent: number; products: number }> {
  const rules = await db
    .select({
      id: pricingRules.id,
      serviceProductId: pricingRules.serviceProductId,
      consumerPriceKobo: pricingRules.consumerPriceKobo,
      isActive: pricingRules.isActive,
      createdAt: pricingRules.createdAt,
    })
    .from(pricingRules)
    .orderBy(pricingRules.serviceProductId, desc(pricingRules.createdAt))
    .limit(20000);

  // Group each product's rules, newest first.
  const byProduct = new Map<string, typeof rules>();
  for (const rule of rules) {
    const list = byProduct.get(rule.serviceProductId) ?? [];
    list.push(rule);
    byProduct.set(rule.serviceProductId, list);
  }

  // Drops from recent changes, where the active price is below the one before it.
  const drops: { ruleId: string; serviceProductId: string; oldKobo: number; newKobo: number }[] = [];
  for (const [serviceProductId, list] of byProduct) {
    const current = list.find((r) => r.isActive);
    if (!current) continue;
    const idx = list.indexOf(current);
    const previous = list[idx + 1];
    if (!previous) continue;
    if (now.getTime() - new Date(current.createdAt).getTime() > RECENT_CHANGE_MS) continue;
    if (current.consumerPriceKobo >= previous.consumerPriceKobo) continue;
    drops.push({ ruleId: current.id, serviceProductId, oldKobo: previous.consumerPriceKobo, newKobo: current.consumerPriceKobo });
  }
  if (drops.length === 0) return { sent: 0, products: 0 };

  // Drops already announced, so each one is sent once.
  const announced = new Set<string>();
  const sentRows = await db
    .select({ metadata: notifications.metadata })
    .from(notifications)
    .where(
      and(
        eq(notifications.channel, "IN_APP"),
        gte(notifications.createdAt, new Date(now.getTime() - 60 * DAY_MS)),
        sql`${notifications.metadata}->>'kind' = 'PRICE_DROP'`
      )
    );
  for (const row of sentRows) {
    const ruleId = (row.metadata ?? {}).ruleId;
    if (typeof ruleId === "string") announced.add(ruleId);
  }

  let sent = 0;
  let products = 0;
  for (const drop of drops) {
    if (announced.has(drop.ruleId)) continue;
    if (sent >= MAX_ALERTS_PER_RUN) break;

    const product = await db.query.serviceProducts.findFirst({ where: eq(serviceProducts.id, drop.serviceProductId) });
    if (!product) continue;

    const buyers = await db
      .selectDistinct({ userId: transactions.userId })
      .from(transactions)
      .where(
        and(
          eq(transactions.status, "SUCCESS"),
          gte(transactions.createdAt, new Date(now.getTime() - BUYER_WINDOW_MS)),
          sql`${transactions.metadata}->>'serviceProductId' = ${drop.serviceProductId}`
        )
      )
      .limit(MAX_ALERTS_PER_RUN);

    const oldNaira = (drop.oldKobo / 100).toLocaleString("en-NG");
    const newNaira = (drop.newKobo / 100).toLocaleString("en-NG");
    const title = `Cheaper ${product.name}`;
    const body = `${product.name} is now ₦${newNaira}, down from ₦${oldNaira}. Open SC Data to buy it.`;

    for (const { userId } of buyers) {
      if (sent >= MAX_ALERTS_PER_RUN) break;
      await notifyUser(userId, title, body, { kind: "PRICE_DROP", ruleId: drop.ruleId, serviceProductId: drop.serviceProductId });
      sent++;
    }
    products++;
  }
  return { sent, products };
}
