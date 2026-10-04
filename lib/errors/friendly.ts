/**
 * Turns whatever an API returned into one calm, plain-English sentence a
 * customer can act on. Pure and dependency-free so it runs in the browser
 * and in tests.
 *
 * Rules:
 *  - never show raw technical text (stack traces, SQL, "Internal error",
 *    field names like serviceProductId, env-var hints);
 *  - keep a server message when it is already written for customers, as
 *    messages like "You have not been charged" matter a lot;
 *  - otherwise fall back to the action-specific text the caller passed
 *    ("Couldn't complete this purchase"), then to a status-based default.
 */

export const GENERIC_ERROR = "Something went wrong on our side. Please try again in a moment.";
export const NETWORK_ERROR = "We couldn't reach the server. Check your internet connection and try again.";
/** Sent by the sign-in step when the password was right but a second factor is needed (or was wrong). */
export const TWO_FACTOR_REQUIRED = "TWO_FACTOR_REQUIRED";
export const TWO_FACTOR_INVALID = "TWO_FACTOR_INVALID";

export const SESSION_EXPIRED = "Your session has expired. Please sign in again.";

const STATUS_MESSAGES: Record<number, string> = {
  400: "Something about that request wasn't right. Please check it and try again.",
  403: "You don't have permission to do that.",
  404: "We couldn't find what you were looking for.",
  408: "That took too long. Please try again.",
  409: "That has already changed. Refresh the page and try again.",
  413: "That is too large to upload.",
  422: "Please check the details you entered and try again.",
  429: "You're going a little fast. Please wait a moment and try again.",
  502: "This is temporarily unavailable. Please try again in a few minutes.",
  503: "This is temporarily unavailable. Please try again in a few minutes.",
  504: "This is temporarily unavailable. Please try again in a few minutes.",
};

/** Words and shapes that mean "a developer wrote this, not a customer-facing message". */
const TECHNICAL =
  /(invalid input|internal (server )?error|exception|undefined|\bnull\b|\bsql\b|database|stack ?trace|econn|etimedout|fetch failed|server error|unexpected token|nextauth|env var|migration|syntaxerror|violates|constraint|relation ")/i;
const CAMEL_CASE_FIELD = /\b[a-z]+[A-Z][A-Za-z]*\b/;

type Details = Record<string, string[] | undefined>;

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function humanizeField(key: string): string {
  const spaced = key.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").toLowerCase();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

function sentence(text: string): string {
  const t = text.trim();
  if (!t) return t;
  const cap = t.charAt(0).toUpperCase() + t.slice(1);
  return /[.!?]$/.test(cap) ? cap : `${cap}.`;
}

export function looksTechnical(message: string): boolean {
  return TECHNICAL.test(message) || CAMEL_CASE_FIELD.test(message);
}

/** Fallback for old-style `{ details: { field: ["msg"] } }` bodies. */
export function detailsToSentence(details: unknown): string | null {
  if (!isRecord(details)) return null;
  const parts: string[] = [];
  for (const [field, msgs] of Object.entries(details as Details)) {
    const first = Array.isArray(msgs) ? msgs.find((m) => typeof m === "string" && m.trim()) : undefined;
    if (!first) continue;
    parts.push(looksTechnical(first) || /^(required|invalid)$/i.test(first.trim()) ? `${humanizeField(field)} needs another look` : first.trim());
    if (parts.length === 2) break;
  }
  return parts.length ? sentence(parts.join(". ")) : null;
}

/**
 * @param status   HTTP status of the failed response
 * @param data     parsed JSON body (anything; may be empty)
 * @param fallback action-specific message, e.g. "Couldn't start funding right now"
 */
export function friendlyError(status: number, data: unknown, fallback?: string): string {
  const body = isRecord(data) ? data : {};
  const raw = typeof body.error === "string" ? body.error.trim() : "";

  // Our own network wrapper already wrote a good message.
  if (body.network === true && raw) return raw;

  if (status === 401) return SESSION_EXPIRED;

  if (raw && raw.length <= 240 && !looksTechnical(raw)) return sentence(raw);

  if (status === 400 || status === 422) {
    const fromDetails = detailsToSentence(body.details);
    if (fromDetails) return fromDetails;
  }

  if (fallback && status !== 429) return sentence(fallback);
  return STATUS_MESSAGES[status] ?? (status >= 500 ? GENERIC_ERROR : STATUS_MESSAGES[400]!);
}

/**
 * NextAuth hands back either a short code ("CredentialsSignin", "Configuration")
 * or the message we threw from `authorize` ("Too many login attempts…").
 * Messages we wrote are shown; codes become something a person can act on.
 */
export function friendlySignInError(code: string | null | undefined): string {
  if (code === TWO_FACTOR_INVALID) {
    return "That code isn't right, or it has expired. Check your authenticator app and try again, or use a recovery code.";
  }
  if (!code || code === "CredentialsSignin") return "That email and password don't match. Check them and try again.";
  const looksLikeCode = /^[A-Z][A-Za-z]+$/.test(code);
  if (looksLikeCode || looksTechnical(code)) return "We're having trouble signing you in right now. Please try again in a moment.";
  return sentence(code);
}
