import crypto from "crypto";
import { and, eq, lte } from "drizzle-orm";
import { db } from "@/lib/db";
import { apiWebhooks, apiWebhookDeliveries } from "@/lib/db/schema";
import { decryptSecret, unpackEncryptedPayload } from "@/lib/security/encryption";

export type WebhookEvent =
  | "transaction.success"
  | "transaction.failed"
  | "transaction.pending"
  | "transaction.refunded"
  | "wallet.low_balance";

const MAX_ATTEMPTS = 6;
// Exponential-ish backoff: 1m, 5m, 30m, 2h, 6h, 24h — spread out so a
// business's temporarily-down endpoint doesn't get hammered.
const BACKOFF_MINUTES = [1, 5, 30, 120, 360, 1440];

function signPayload(secret: string, timestamp: number, body: string): string {
  return crypto.createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");
}

/**
 * Fans an event out to every webhook this business has subscribed to
 * it. Fire-and-forget from the caller's perspective (a webhook
 * delivery failure must never fail the underlying purchase/refund) —
 * every attempt, success or failure, is durably recorded in
 * api_webhook_deliveries so the retry cron (retryFailedDeliveries) can
 * pick up where this left off.
 */
export async function dispatchWebhookEvent(
  businessId: string,
  event: WebhookEvent,
  payload: Record<string, unknown>
): Promise<void> {
  // api_webhooks is keyed by apiClientId, not businessId directly, so
  // resolve through api_clients first — a business with multiple API
  // clients gets webhooks fired for each client that's subscribed.
  const { apiClients } = await import("@/lib/db/schema");
  const clients = await db.query.apiClients.findMany({ where: eq(apiClients.businessId, businessId) });

  for (const client of clients) {
    const webhooks = await db.query.apiWebhooks.findMany({
      where: and(eq(apiWebhooks.apiClientId, client.id), eq(apiWebhooks.isActive, true)),
    });

    for (const webhook of webhooks) {
      if (!webhook.subscribedEvents.includes(event)) continue;
      await deliverOrScheduleRetry(webhook, event, payload);
    }
  }
}

async function deliverOrScheduleRetry(
  webhook: typeof apiWebhooks.$inferSelect,
  event: WebhookEvent,
  payload: Record<string, unknown>
): Promise<void> {
  const [delivery] = await db
    .insert(apiWebhookDeliveries)
    .values({ webhookId: webhook.id, event, payload, status: "PENDING", attemptCount: 0 })
    .returning();
  if (!delivery) return;

  await attemptDelivery(webhook, delivery.id, event, payload, 0);
}

async function attemptDelivery(
  webhook: typeof apiWebhooks.$inferSelect,
  deliveryId: string,
  event: WebhookEvent,
  payload: Record<string, unknown>,
  attemptNumber: number
): Promise<void> {
  const body = JSON.stringify({ event, data: payload });
  const timestamp = Math.floor(Date.now() / 1000);
  const secret = decryptSecret(unpackEncryptedPayload(webhook.encryptedSecret));
  const signature = signPayload(secret, timestamp, body);

  try {
    const res = await fetch(webhook.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Webhook-Signature": signature,
        "X-Webhook-Timestamp": String(timestamp),
      },
      body,
      signal: AbortSignal.timeout(10_000),
      // Never follow redirects: a public https URL could 302 us to an
      // internal address, bypassing the URL check done at creation time.
      // A redirect response is treated as a failed delivery below.
      redirect: "manual",
    });

    if (res.ok) {
      await db
        .update(apiWebhookDeliveries)
        .set({ status: "DELIVERED", attemptCount: attemptNumber + 1, lastAttemptAt: new Date(), responseStatus: res.status })
        .where(eq(apiWebhookDeliveries.id, deliveryId));
      return;
    }
    await scheduleRetryOrExhaust(deliveryId, attemptNumber, res.status);
  } catch {
    await scheduleRetryOrExhaust(deliveryId, attemptNumber, null);
  }
}

async function scheduleRetryOrExhaust(deliveryId: string, attemptNumber: number, responseStatus: number | null): Promise<void> {
  const nextAttempt = attemptNumber + 1;
  if (nextAttempt >= MAX_ATTEMPTS) {
    await db
      .update(apiWebhookDeliveries)
      .set({ status: "EXHAUSTED", attemptCount: nextAttempt, lastAttemptAt: new Date(), responseStatus: responseStatus ?? undefined })
      .where(eq(apiWebhookDeliveries.id, deliveryId));
    return;
  }

  const backoffMinutes = BACKOFF_MINUTES[Math.min(nextAttempt - 1, BACKOFF_MINUTES.length - 1)] ?? 1440;
  await db
    .update(apiWebhookDeliveries)
    .set({
      status: "PENDING",
      attemptCount: nextAttempt,
      lastAttemptAt: new Date(),
      nextRetryAt: new Date(Date.now() + backoffMinutes * 60_000),
      responseStatus: responseStatus ?? undefined,
    })
    .where(eq(apiWebhookDeliveries.id, deliveryId));
}

/** Run on a schedule (spec §29 "retry policy"). Picks up anything due for retry and tries again. */
export async function retryFailedDeliveries(limit = 50): Promise<{ attempted: number }> {
  const due = await db
    .select()
    .from(apiWebhookDeliveries)
    .where(and(eq(apiWebhookDeliveries.status, "PENDING"), lte(apiWebhookDeliveries.nextRetryAt, new Date())))
    .limit(limit);

  for (const delivery of due) {
    const webhook = await db.query.apiWebhooks.findFirst({ where: eq(apiWebhooks.id, delivery.webhookId) });
    if (!webhook) continue;
    await attemptDelivery(webhook, delivery.id, delivery.event, delivery.payload, delivery.attemptCount);
  }

  return { attempted: due.length };
}
