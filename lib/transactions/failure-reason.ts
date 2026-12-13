/**
 * Turns a provider's failure text into something a customer can read. Plain sentences from the provider
 * (for example "only available for whitelisted customers") are shown as they are. Anything that looks like
 * a technical error (HTTP codes, timeouts, config or stack text) is replaced with a general message, so
 * internal details never reach the customer.
 */
const GENERIC = "The network provider couldn't complete this request.";
const TECHNICAL = /http|timed? ?out|not set|unknown|undefined|null|stack|econn|enotfound|\bat\s|api[_ ]key|token|\d{3}\b/i;

export function customerFacingReason(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const text = raw.trim();
  if (!text) return null;
  if (text.length > 200 || TECHNICAL.test(text)) return GENERIC;
  return text;
}
