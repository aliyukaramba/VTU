export type Network = "MTN" | "GLO" | "AIRTEL" | "9MOBILE";

/**
 * Nigerian mobile prefixes (the digits after the country code, starting with 0), from the NCC
 * allocations on Wikipedia. Number portability (2013) means a prefix can be out of date, so the
 * provider's rejection is still handled by the normal refund path.
 * 07025 and 07026 are five-digit MTN ranges, so five-digit entries are checked before four-digit ones.
 */
const PREFIXES: Record<Network, readonly string[]> = {
  MTN: ["0703", "0706", "0803", "0806", "0810", "0813", "0814", "0816", "0903", "0906", "0913", "0916", "07025", "07026", "0704", "0707"],
  GLO: ["0705", "0805", "0807", "0811", "0815", "0905", "0915"],
  AIRTEL: ["0701", "0708", "0802", "0808", "0812", "0901", "0902", "0904", "0907", "0911", "0912"],
  "9MOBILE": ["0809", "0817", "0818", "0908", "0909"],
};

const LOOKUP = new Map<string, Network>();
for (const [network, prefixes] of Object.entries(PREFIXES) as [Network, readonly string[]][]) {
  for (const p of prefixes) LOOKUP.set(p, network);
}

/** Converts an E.164 Nigerian number (+234...) to the local 0-prefixed form. Returns null for anything else. */
export function toLocalNigerian(e164: string): string | null {
  const digits = e164.replace(/\D/g, "");
  if (!digits.startsWith("234") || digits.length !== 13) return null;
  return "0" + digits.slice(3);
}

/** Returns the network for a normalized Nigerian number, or null when no prefix matches. */
export function detectNetwork(e164: string): Network | null {
  const local = toLocalNigerian(e164);
  if (!local) return null;
  return LOOKUP.get(local.slice(0, 5)) ?? LOOKUP.get(local.slice(0, 4)) ?? null;
}
