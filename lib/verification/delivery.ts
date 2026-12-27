import { env } from "@/lib/env";
import { emailLogoUrl, renderEmail } from "@/lib/email/template";

/** Thrown when no provider is configured, so callers can say "not available" instead of "failed". */
export class DeliveryNotConfiguredError extends Error {
  constructor(public readonly channel: "EMAIL" | "PHONE") {
    super(`No ${channel === "EMAIL" ? "email" : "SMS"} provider is configured`);
    this.name = "DeliveryNotConfiguredError";
  }
}

export class DeliveryFailedError extends Error {
  constructor(public readonly channel: "EMAIL" | "PHONE", detail: string) {
    super(detail);
    this.name = "DeliveryFailedError";
  }
}

const isDev = env.NODE_ENV !== "production";

/** True when real emails can go out (or we're in development, where codes print to the console). */
export function emailDeliveryAvailable(): boolean {
  return isDev || !!(env.RESEND_API_KEY && env.EMAIL_FROM);
}

/**
 * Email via Resend (https://resend.com/docs/api-reference/emails/send-email):
 * POST /emails with a Bearer key and { from, to, subject, html, text }.
 * EMAIL_FROM must be on a domain verified in Resend.
 */
export async function sendEmailCode(to: string, code: string, firstName?: string | null): Promise<void> {
  if (!env.RESEND_API_KEY || !env.EMAIL_FROM) {
    if (isDev) {
      console.warn(`[verification] DEV ONLY — no email provider configured. Code for ${to}: ${code}`);
      return;
    }
    throw new DeliveryNotConfiguredError("EMAIL");
  }

  const hello = firstName ? `Hi ${firstName},` : "Hi,";
  const email = renderEmail({
    subject: `${code} is your SC Data verification code`,
    preheader: "Use this code to verify your email address.",
    greeting: hello,
    paragraphs: ["Use the code below to verify your email address."],
    code: { label: "Verification code", value: code, hint: "Enter it in the app. It expires in a few minutes." },
    note: "If you didn't ask for this code, you can ignore this email. Nobody can use it without access to this inbox.",
  }, { logoUrl: emailLogoUrl() });

  let res: Response;
  try {
    res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: env.EMAIL_FROM, to: [to], subject: email.subject, html: email.html, text: email.text }),
    });
  } catch (err) {
    throw new DeliveryFailedError("EMAIL", err instanceof Error ? err.message : "network error");
  }
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new DeliveryFailedError("EMAIL", `Resend responded ${res.status}: ${detail.slice(0, 300)}`);
  }
}

/**
 * Welcome email sent once, right after signup. Same Resend request as the codes. It does nothing when email
 * is not configured (signup must never depend on it). Callers should catch errors and carry on.
 */
export async function sendWelcomeEmail(to: string, firstName?: string | null): Promise<void> {
  if (!env.RESEND_API_KEY || !env.EMAIL_FROM) return;

  const baseUrl = env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "");
  const email = renderEmail({
    subject: "Welcome to SC Data",
    preheader: "Your wallet is ready. Buy airtime and data in a few taps.",
    greeting: firstName ? `Welcome, ${firstName}!` : "Welcome!",
    paragraphs: [
      "Your SC Data account is ready. Fund your wallet, then buy airtime, data, electricity or cable TV in a few taps.",
      "We also sent a separate code to verify your email. Verify it to keep your account secure.",
    ],
    action: { label: "Open SC Data", url: `${baseUrl}/dashboard` },
    note: "You're getting this because you created an SC Data account.",
  }, { logoUrl: emailLogoUrl() });

  let res: Response;
  try {
    res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: env.EMAIL_FROM, to: [to], subject: email.subject, html: email.html, text: email.text }),
    });
  } catch (err) {
    throw new DeliveryFailedError("EMAIL", err instanceof Error ? err.message : "network error");
  }
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new DeliveryFailedError("EMAIL", `Resend responded ${res.status}: ${detail.slice(0, 300)}`);
  }
}

/**
 * SMS via Termii's messaging API: POST {BASE_URL}/api/sms/send with
 * { to, from, sms, type, channel, api_key } (checked against Termii's published
 * docs). Three things must be true on the Termii side or messages will not arrive:
 *   - SMS_SENDER_ID is an APPROVED sender ID (3-11 letters/digits);
 *   - SMS_CHANNEL is "dnd" for OTPs. Termii says the "generic" route is promotional
 *     only, skips numbers on Do-Not-Disturb, and may get a sender ID blocked if used
 *     for OTPs. The DND route has to be activated by Termii support;
 *   - SMS_BASE_URL is the base URL on YOUR dashboard (accounts differ).
 * Not yet run against a live account, so send yourself a test code first. For another
 * SMS provider, this one function is the only thing to change.
 */
export async function sendSmsCode(toE164: string, code: string): Promise<void> {
  if (!env.SMS_PROVIDER_API_KEY || !env.SMS_SENDER_ID) {
    if (isDev) {
      console.warn(`[verification] DEV ONLY — no SMS provider configured. Code for ${toE164}: ${code}`);
      return;
    }
    throw new DeliveryNotConfiguredError("PHONE");
  }

  let res: Response;
  try {
    res = await fetch(`${env.SMS_BASE_URL.replace(/\/+$/, "")}/api/sms/send`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        to: toE164.replace(/^\+/, ""),
        from: env.SMS_SENDER_ID,
        sms: `Your verification code is ${code}. It works for the next few minutes.`,
        type: "plain",
        channel: env.SMS_CHANNEL,
        api_key: env.SMS_PROVIDER_API_KEY,
      }),
    });
  } catch (err) {
    throw new DeliveryFailedError("PHONE", err instanceof Error ? err.message : "network error");
  }
  const body = await res.text().catch(() => "");
  // Termii answers { "code": "ok", "message": "Successfully Sent", ... } on success.
  let providerCode: unknown;
  try {
    providerCode = (JSON.parse(body) as { code?: unknown }).code;
  } catch {
    providerCode = undefined;
  }
  if (!res.ok || (providerCode !== undefined && providerCode !== "ok")) {
    throw new DeliveryFailedError("PHONE", `SMS provider responded ${res.status}: ${body.slice(0, 300)}`);
  }
}

/** Same Resend request as the verification email, with wording for a password reset. */
export async function sendPasswordResetEmail(to: string, code: string, firstName?: string | null): Promise<void> {
  if (!env.RESEND_API_KEY || !env.EMAIL_FROM) {
    if (isDev) {
      console.warn(`[password-reset] DEV ONLY — no email provider configured. Reset code for ${to}: ${code}`);
      return;
    }
    throw new DeliveryNotConfiguredError("EMAIL");
  }

  const hello = firstName ? `Hi ${firstName},` : "Hi,";
  const email = renderEmail({
    subject: `${code} is your SC Data password reset code`,
    preheader: "Use this code to reset your password.",
    greeting: hello,
    paragraphs: ["We received a request to reset your password. Enter the code below in the app to continue."],
    code: { label: "Password reset code", value: code, hint: "It expires in a few minutes." },
    note: "If you didn't ask to reset your password, ignore this email. Your password has not been changed, and nobody can use the code without access to this inbox.",
  }, { logoUrl: emailLogoUrl() });

  let res: Response;
  try {
    res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: env.EMAIL_FROM, to: [to], subject: email.subject, html: email.html, text: email.text }),
    });
  } catch (err) {
    throw new DeliveryFailedError("EMAIL", err instanceof Error ? err.message : "network error");
  }
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new DeliveryFailedError("EMAIL", `Resend responded ${res.status}: ${detail.slice(0, 300)}`);
  }
}
