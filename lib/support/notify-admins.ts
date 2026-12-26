import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { profiles, transactions, users } from "@/lib/db/schema";
import { env } from "@/lib/env";
import { emailLogoUrl, renderEmail } from "@/lib/email/template";
import { reportServerError } from "@/lib/bug-reports/report";

type NewTicket = { id: string; userId: string; subject: string; transactionId: string | null };

/**
 * Emails the support inboxes in SUPPORT_ALERT_EMAILS when a customer opens a ticket (from the app or the
 * website). The email has a button that opens the ticket in the admin panel.
 *
 * - Never throws: a failed email must not stop the ticket being created.
 * - Does nothing unless RESEND_API_KEY, EMAIL_FROM and SUPPORT_ALERT_EMAILS are set.
 */
export async function emailAdminsNewTicket(ticket: NewTicket): Promise<void> {
  try {
    const recipients = (env.SUPPORT_ALERT_EMAILS ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (!env.RESEND_API_KEY || !env.EMAIL_FROM || recipients.length === 0) return;

    const [profile, user, txn] = await Promise.all([
      db.query.profiles.findFirst({ where: eq(profiles.userId, ticket.userId) }),
      db.query.users.findFirst({ where: eq(users.id, ticket.userId) }),
      ticket.transactionId
        ? db.query.transactions.findFirst({ where: eq(transactions.id, ticket.transactionId) })
        : Promise.resolve(undefined),
    ]);

    // First and last names are optional on profiles, so skip whichever is missing.
    const name = [profile?.firstName, profile?.lastName].filter(Boolean).join(" ") || "A customer";
    const baseUrl = env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "");
    const ticketUrl = `${baseUrl}/admin/support/${ticket.id}`;

    const rows: [string, string][] = [
      ["Customer", name],
      ...(user?.email ? [["Email", user.email] as [string, string]] : []),
      ["Subject", ticket.subject],
      ...(txn ? [["Transaction reference", txn.clientReference] as [string, string]] : []),
      ["Opened", new Date().toLocaleString("en-NG", { timeZone: "Africa/Lagos" })],
    ];

    const email = renderEmail(
      {
        subject: `New support ticket: ${ticket.subject}`,
        preheader: `${name} opened a support ticket.`,
        greeting: "Hello support team,",
        paragraphs: [`${name} has opened a new support ticket. Open it to read and reply.`],
        details: rows,
        action: { label: "Open ticket", url: ticketUrl },
        note: "Sent automatically when a customer opens a ticket. You need to be signed in to the admin panel to open it.",
      },
      { logoUrl: emailLogoUrl() }
    );

    const sent = await sendResend(recipients, email.subject, email.html, email.text);
    if (!sent) console.error("[support-ticket-email] could not send");
  } catch (err) {
    console.error("[support-ticket-email] could not send", err);
    await reportServerError("support-ticket-email", err);
  }
}

async function sendResend(to: string[], subject: string, html: string, text: string): Promise<boolean> {
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: env.EMAIL_FROM, to, subject, html, text }),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) {
      console.error(`[support-ticket-email] Resend responded ${res.status}`);
      return false;
    }
    return true;
  } catch (err) {
    console.error("[support-ticket-email] Resend request failed", err);
    return false;
  }
}
