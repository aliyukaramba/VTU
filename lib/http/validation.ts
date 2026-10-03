import { NextResponse } from "next/server";
import type { ZodError, ZodIssue } from "zod";

/** Friendly names for fields whose code name reads badly to a customer. */
const LABELS: Record<string, string> = {
  serviceProductId: "plan",
  phoneNumber: "phone number",
  amountNaira: "amount",
  amountPerRecipientNaira: "amount per recipient",
  rawRecipientInput: "recipient list",
  transactionPin: "PIN",
  currentPin: "current PIN",
  newPin: "new PIN",
  pin: "PIN",
  bankCode: "bank",
  accountNumber: "account number",
  firstName: "first name",
  lastName: "last name",
  dateOfBirth: "date of birth",
  clientReference: "reference",
};

function label(path: (string | number)[], overrides?: Record<string, string>): string {
  const key = String(path[path.length - 1] ?? "value");
  if (overrides?.[key]) return overrides[key]!;
  if (LABELS[key]) return LABELS[key]!;
  return key.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").toLowerCase();
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** One plain-English sentence per problem, in a customer's words rather than Zod's. */
export function describeIssue(issue: ZodIssue, overrides?: Record<string, string>): string {
  const name = label(issue.path, overrides);
  switch (issue.code) {
    case "invalid_type":
      return issue.received === "undefined" || issue.received === "null"
        ? `Enter your ${name}.`
        : `${cap(name)} isn't in the right format.`;
    case "too_small":
      if (issue.type === "string") {
        return issue.minimum === 1 ? `${cap(name)} can't be empty.` : `${cap(name)} must be at least ${plural(Number(issue.minimum), "character")}.`;
      }
      if (issue.type === "array") return `Add at least ${plural(Number(issue.minimum), "item")}.`;
      return `${cap(name)} must be at least ${issue.minimum}.`;
    case "too_big":
      if (issue.type === "string") return `${cap(name)} must be at most ${plural(Number(issue.maximum), "character")}.`;
      if (issue.type === "array") return `Add no more than ${plural(Number(issue.maximum), "item")}.`;
      return `${cap(name)} can't be more than ${issue.maximum}.`;
    case "invalid_string":
      if (issue.validation === "email") return "Enter a valid email address.";
      if (issue.validation === "url") return "Enter a valid web address.";
      if (issue.validation === "regex" && issue.message && issue.message !== "Invalid") return issue.message;
      return `${cap(name)} isn't in the right format.`;
    case "invalid_enum_value":
      return `Choose a valid ${name}.`;
    case "custom":
      return issue.message || `${cap(name)} isn't valid.`;
    default:
      return issue.message && issue.message !== "Invalid input" ? issue.message : `${cap(name)} isn't valid.`;
  }
}

/** Unique sentences, in the order the problems were found. */
export function friendlyIssues(error: ZodError, overrides?: Record<string, string>): string[] {
  return [...new Set(error.issues.map((i) => describeIssue(i, overrides)))];
}

/**
 * Drop-in for `{ error: "Invalid input", details: ... }`: a 422 whose
 * `error` is something a customer can act on. `details` is kept for any
 * client that wants per-field handling.
 */
export function validationResponse(error: ZodError, overrides?: Record<string, string>): NextResponse {
  const sentences = friendlyIssues(error, overrides);
  return NextResponse.json(
    { error: sentences.slice(0, 2).join(" ") || "Please check the details you entered and try again.", details: error.flatten().fieldErrors },
    { status: 422 }
  );
}
