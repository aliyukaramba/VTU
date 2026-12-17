import { eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { profiles, transactions, users } from "@/lib/db/schema";
import { env } from "@/lib/env";
import { describeService, recipientOf } from "@/lib/transactions/describe";
import { formatNaira } from "@/lib/wallet/money";
import { reportServerError } from "@/lib/bug-reports/report";
import { emailLogoUrl, renderEmail } from "@/lib/email/template";

/**
 * Emails the customer the details of a successful electricity or cable purchase.
 * For prepaid electricity this includes the token to enter on the meter.
 *
 * - Runs once per transaction (recorded in the transaction's metadata).
 * - Never throws: a failed email must not affect the purchase.
 * - Does nothing if email is not configured (RESEND_API_KEY and EMAIL_FROM).
 */
export async function emailPurchaseReceipt(transactionId: string): Promise<void> {
  try {
    if (!env.RESEND_API_KEY || !env.EMAIL_FROM) return;

    const txn = await db.query.transactions.findFirst({ where: eq(transactions.id, transactionId) });
    if (!txn || txn.status !== "SUCCESS") return;
    if (txn.type !== "ELECTRICITY" && txn.type !== "CABLE") return;

    const meta = (txn.metadata ?? {}) as Record<string, unknown>;
    if (meta.receiptEmailedAt) return;

    const user = await db.query.users.findFirst({ where: eq(users.id, txn.userId) });
    if (!user?.email) return;
    const profile = await db.query.profiles.findFirst({ where: eq(profiles.userId, txn.userId) });
    const firstName = profile?.firstName ?? null;

    const service = describeService(txn.type, txn.service, meta);
    const recipient = recipientOf(txn.type, meta);
    const token = typeof meta.token === "string" ? meta.token : null;
    const units = typeof meta.units === "string" || typeof meta.units === "number" ? String(meta.units) : null;
    const hello = firstName ? `Hi ${firstName},` : "Hi,";
    const amount = formatNaira(txn.amountKobo);

    const rows: [string, string][] = [
      ["Service", service],
      ...(recipient ? [[txn.type === "ELECTRICITY" ? "Meter number" : "Smartcard number", recipient] as [string, string]] : []),
      ["Amount", amount],
      ...(units ? [["Units", units] as [string, string]] : []),
      ["Reference", txn.clientReference],
      ["Date", new Date(txn.completedAt ?? txn.createdAt).toUTCString()],
    ];

    const email = renderEmail({
      subject: token ? `Your ${service} token` : `Your ${service} receipt`,
      preheader: token ? `Your ${service} token is inside.` : `Your ${service} purchase was successful.`,
      greeting: hello,
      paragraphs: [`Your ${service} purchase was successful.`],
      ...(token
        ? { code: { label: "Your token", value: token, hint: "Enter it on your meter exactly as shown." } }
        : {}),
      details: rows,
      note: "Keep this email for your records. If something doesn't look right, contact SC Data support and quote the reference.",
    }, { logoUrl: emailLogoUrl() });

    const sent = await sendResend(user.email, email.subject, email.html, email.text);
    if (!sent) return;

    await db
      .update(transactions)
      .set({ metadata: sql`coalesce(${transactions.metadata}, '{}'::jsonb) || ${JSON.stringify({ receiptEmailedAt: new Date().toISOString() })}::jsonb` })
      .where(eq(transactions.id, transactionId));
  } catch (err) {
    console.error("[receipt-email] could not send", err);
    await reportServerError("receipt-email", err);
  }
}

async function sendResend(to: string, subject: string, html: string, text: string): Promise<boolean> {
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: env.EMAIL_FROM, to: [to], subject, html, text }),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) {
      console.error(`[receipt-email] Resend responded ${res.status}`);
      return false;
    }
    return true;
  } catch (err) {
    console.error("[receipt-email] Resend request failed", err);
    return false;
  }
}
