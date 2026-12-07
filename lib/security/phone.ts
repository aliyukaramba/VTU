import { parsePhoneNumberFromString } from "libphonenumber-js";

/**
 * Normalizes any of the accepted Nigerian phone formats to a single
 * canonical E.164 string, so 08012345678 / 8012345678 / 2348012345678 /
 * +2348012345678 are recognized as the SAME recipient (spec §20) rather
 * than four different people in a Giveaway.
 *
 * Returns null for anything that doesn't parse as a valid Nigerian
 * mobile number — callers must treat null as "invalid, reject/flag it",
 * never silently drop or guess.
 */
export function normalizeNigerianPhone(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // libphonenumber-js needs a country hint for national-format input
  // (08012345678); it infers correctly once a leading "+" or "234" is
  // present, so we just always pass "NG" as the default region.
  const parsed = parsePhoneNumberFromString(trimmed, "NG");
  if (!parsed || !parsed.isValid()) return null;
  if (parsed.country !== "NG") return null;

  return parsed.number; // E.164, e.g. "+2348012345678"
}

/** SmartTeck (and most Nigerian VTU providers) expect local format without the leading "+234". */
export function toLocalFormat(e164: string): string {
  if (!e164.startsWith("+234")) {
    throw new Error(`Expected E.164 Nigerian number, got: ${e164}`);
  }
  return `0${e164.slice(4)}`;
}

/**
 * Splits a pasted block of recipient numbers on spaces, commas,
 * newlines, or semicolons (spec §13), and drops empty fragments.
 */
export function splitRecipientInput(raw: string): string[] {
  return raw
    .split(/[\s,;]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

export interface ParsedRecipient {
  raw: string;
  normalized: string | null; // null means invalid
}

/**
 * Parses + normalizes a raw recipient block, then dedupes by normalized
 * number (keeping the first occurrence's raw text for display). This is
 * the function the Giveaway "N recipients found, M valid, K duplicates
 * removed" summary (spec §14) is built on.
 */
export function parseAndDedupeRecipients(raw: string): {
  valid: ParsedRecipient[];
  invalid: ParsedRecipient[];
  duplicateCount: number;
} {
  const fragments = splitRecipientInput(raw);
  const seen = new Set<string>();
  const valid: ParsedRecipient[] = [];
  const invalid: ParsedRecipient[] = [];
  let duplicateCount = 0;

  for (const fragment of fragments) {
    const normalized = normalizeNigerianPhone(fragment);
    if (!normalized) {
      invalid.push({ raw: fragment, normalized: null });
      continue;
    }
    if (seen.has(normalized)) {
      duplicateCount += 1;
      continue;
    }
    seen.add(normalized);
    valid.push({ raw: fragment, normalized });
  }

  return { valid, invalid, duplicateCount };
}
