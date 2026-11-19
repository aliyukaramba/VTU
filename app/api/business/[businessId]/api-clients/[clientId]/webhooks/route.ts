import { NextResponse } from "next/server";
import { z } from "zod";
import crypto from "crypto";
import { and, eq } from "drizzle-orm";
import { requireSession } from "@/lib/auth/session";
import { requireBusinessPermission, BUSINESS_PERMISSIONS, ForbiddenError } from "@/lib/auth/rbac";
import { db } from "@/lib/db";
import { apiClients, apiWebhooks } from "@/lib/db/schema";
import { encryptSecret, packEncryptedPayload } from "@/lib/security/encryption";
import { recordAuditLog } from "@/lib/security/audit";
import { validationResponse } from "@/lib/http/validation";

export const dynamic = "force-dynamic";

const EVENTS = ["transaction.success", "transaction.failed", "transaction.pending", "transaction.refunded", "wallet.low_balance"] as const;

/**
 * Webhook targets are a server-side request forgery vector: we will
 * POST to whatever URL a business supplies from our own network. So we
 * require https and reject hosts that are obviously internal. This is a
 * first line only — it does NOT stop a public hostname that resolves to
 * a private IP (DNS rebinding). Before production, resolve the host and
 * check the resulting IP at delivery time (in lib/webhooks/dispatch.ts),
 * or send webhooks through an egress proxy that blocks private ranges.
 */
function isAllowedWebhookUrl(raw: string): boolean {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  if (url.protocol !== "https:") return false;
  const host = url.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) return false;
  if (/^(127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(host)) return false;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(host)) return false;
  if (host === "::1" || host.startsWith("[")) return false;
  return true;
}

async function authorize(params: { businessId: string; clientId: string }) {
  const session = await requireSession();
  await requireBusinessPermission(session.user.id, params.businessId, BUSINESS_PERMISSIONS.MANAGE_API);
  const client = await db.query.apiClients.findFirst({ where: eq(apiClients.id, params.clientId) });
  if (!client || client.businessId !== params.businessId) return { session, client: null };
  return { session, client };
}

export async function GET(
  _req: Request,
  props: { params: Promise<{ businessId: string; clientId: string }> }
) {
  const params = await props.params;
  try {
    const { client } = await authorize(params);
    if (!client) return NextResponse.json({ error: "We couldn't find that API client." }, { status: 404 });

    const hooks = await db.query.apiWebhooks.findMany({ where: eq(apiWebhooks.apiClientId, client.id) });
    // The secret is never returned after creation — not even encrypted.
    return NextResponse.json({
      data: hooks.map((h) => ({ id: h.id, url: h.url, subscribedEvents: h.subscribedEvents, isActive: h.isActive })),
    });
  } catch (err) {
    if (err instanceof ForbiddenError) return NextResponse.json({ error: err.message }, { status: 403 });
    return NextResponse.json({ error: "Your session has expired. Please sign in again." }, { status: 401 });
  }
}

const createSchema = z.object({
  url: z.string().url().max(500),
  events: z.array(z.enum(EVENTS)).min(1),
});

export async function POST(
  req: Request,
  props: { params: Promise<{ businessId: string; clientId: string }> }
) {
  const params = await props.params;
  let ctx;
  try {
    ctx = await authorize(params);
  } catch (err) {
    if (err instanceof ForbiddenError) return NextResponse.json({ error: err.message }, { status: 403 });
    return NextResponse.json({ error: "Your session has expired. Please sign in again." }, { status: 401 });
  }
  if (!ctx.client) return NextResponse.json({ error: "We couldn't find that API client." }, { status: 404 });

  const body = await req.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return validationResponse(parsed.error);
  }
  if (!isAllowedWebhookUrl(parsed.data.url)) {
    return NextResponse.json({ error: "Use a public web address that starts with https://." }, { status: 422 });
  }

  const secret = `whsec_${crypto.randomBytes(32).toString("base64url")}`;

  const [hook] = await db
    .insert(apiWebhooks)
    .values({
      apiClientId: ctx.client.id,
      url: parsed.data.url,
      encryptedSecret: packEncryptedPayload(encryptSecret(secret)),
      subscribedEvents: parsed.data.events,
    })
    .returning();

  await recordAuditLog({
    actor: `USER:${ctx.session.user.id}`,
    action: "WEBHOOK_CREATED",
    entity: "api_client",
    entityId: ctx.client.id,
    metadata: { url: parsed.data.url, events: parsed.data.events },
  });

  // Shown exactly once, same as API keys — the business needs it to verify signatures.
  return NextResponse.json({ id: hook?.id, url: parsed.data.url, signingSecret: secret }, { status: 201 });
}

const deleteSchema = z.object({ webhookId: z.string().min(1) });

export async function DELETE(
  req: Request,
  props: { params: Promise<{ businessId: string; clientId: string }> }
) {
  const params = await props.params;
  let ctx;
  try {
    ctx = await authorize(params);
  } catch (err) {
    if (err instanceof ForbiddenError) return NextResponse.json({ error: err.message }, { status: 403 });
    return NextResponse.json({ error: "Your session has expired. Please sign in again." }, { status: 401 });
  }
  if (!ctx.client) return NextResponse.json({ error: "We couldn't find that API client." }, { status: 404 });

  const body = await req.json().catch(() => null);
  const parsed = deleteSchema.safeParse(body);
  if (!parsed.success) return validationResponse(parsed.error);

  await db.delete(apiWebhooks).where(and(eq(apiWebhooks.id, parsed.data.webhookId), eq(apiWebhooks.apiClientId, ctx.client.id)));

  await recordAuditLog({
    actor: `USER:${ctx.session.user.id}`,
    action: "WEBHOOK_DELETED",
    entity: "api_client",
    entityId: ctx.client.id,
  });

  return NextResponse.json({ removed: true });
}
