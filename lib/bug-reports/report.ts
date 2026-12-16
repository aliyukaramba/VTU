import { createHash } from "node:crypto";
import { and, gt, isNotNull, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { errorReports } from "@/lib/db/schema";

/**
 * Reports an unexpected server error as a GitHub issue, once per distinct error.
 *
 * - Never throws and never blocks a response for long (4 second cap on the GitHub call).
 * - Scrubs emails, phone numbers and token-like strings before anything leaves the server.
 * - Opens issues WITHOUT the "bug" label, so the bug agent only runs when you triage
 *   an error and add that label yourself.
 * - At most MAX_NEW_ISSUES_PER_HOUR new issues, so a bad deploy cannot flood the repo.
 * - Does nothing unless GITHUB_BUG_TOKEN and GITHUB_REPO (owner/name) are set.
 */

const MAX_NEW_ISSUES_PER_HOUR = 5;
const COMMENT_AT = [10, 100, 1000];
const GITHUB_TIMEOUT_MS = 4000;

export async function reportServerError(scope: string, err: unknown): Promise<void> {
  try {
    const token = process.env.GITHUB_BUG_TOKEN;
    const repo = process.env.GITHUB_REPO;
    if (!token || !repo) return;

    const { name, message, frames } = summarise(err);
    const fingerprint = createHash("sha256").update(`${scope}|${name}|${frames[0] ?? ""}`).digest("hex").slice(0, 16);
    const safeMessage = scrub(message).slice(0, 500);

    // Count every occurrence; the row is created on the first one.
    const [row] = await db
      .insert(errorReports)
      .values({ fingerprint, scope, message: safeMessage })
      .onConflictDoUpdate({
        target: errorReports.fingerprint,
        set: { occurrences: sql`${errorReports.occurrences} + 1`, lastSeen: sql`now()` },
      })
      .returning({ occurrences: errorReports.occurrences, issueNumber: errorReports.githubIssueNumber });

    if (!row) return;

    if (row.issueNumber === null) {
      if (await tooManyNewIssuesRecently()) return;
      const title = scrub(`[production] ${scope}: ${message}`).slice(0, 120);
      const body = [
        `Automatically reported from production.`,
        ``,
        `- Where: \`${scope}\``,
        `- Error: \`${name}\``,
        `- Message: ${safeMessage || "(none)"}`,
        ``,
        "```",
        frames.slice(0, 6).map(scrub).join("\n"),
        "```",
        ``,
        `To have the bug agent look into this, add the \`bug\` label to this issue.`,
      ].join("\n");
      const number = await createIssue(token, repo, title, body);
      if (number !== null) {
        await db
          .update(errorReports)
          .set({ githubIssueNumber: number })
          .where(sql`${errorReports.fingerprint} = ${fingerprint}`);
      }
      return;
    }

    if (COMMENT_AT.includes(row.occurrences)) {
      await commentOnIssue(token, repo, row.issueNumber, `This error has now happened ${row.occurrences} times.`);
    }
  } catch (reportingError) {
    console.error("[bug-reports] could not report error", reportingError);
  }
}

function summarise(err: unknown): { name: string; message: string; frames: string[] } {
  if (err instanceof Error) {
    const frames = (err.stack ?? "")
      .split("\n")
      .slice(1)
      .map((line) => line.trim())
      .filter((line) => line.startsWith("at "));
    return { name: err.name, message: err.message, frames };
  }
  return { name: "NonError", message: String(err), frames: [] };
}

/** Removes personal data and secrets before text is sent to GitHub. */
export function scrub(text: string): string {
  return text
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[email]")
    .replace(/(?:\+?234|0)[789][01]\d{8}\b/g, "[phone]")
    .replace(/\b(?:vtu|sc)_(?:live|test)_[A-Za-z0-9]+/g, "[api-key]")
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer [token]")
    .replace(/\b[A-Za-z0-9+/=_-]{32,}\b/g, "[token]");
}

async function tooManyNewIssuesRecently(): Promise<boolean> {
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(errorReports)
    .where(and(isNotNull(errorReports.githubIssueNumber), gt(errorReports.firstSeen, sql`now() - interval '1 hour'`)));
  return Number(row?.count ?? 0) >= MAX_NEW_ISSUES_PER_HOUR;
}

async function createIssue(token: string, repo: string, title: string, body: string): Promise<number | null> {
  const res = await github(token, `/repos/${repo}/issues`, "POST", { title, body, labels: ["production-error"] });
  if (!res) return null;
  const json = (await res.json()) as { number?: number };
  return typeof json.number === "number" ? json.number : null;
}

async function commentOnIssue(token: string, repo: string, number: number, body: string): Promise<void> {
  await github(token, `/repos/${repo}/issues/${number}/comments`, "POST", { body });
}

async function github(token: string, path: string, method: string, payload: unknown): Promise<Response | null> {
  try {
    const res = await fetch(`https://api.github.com${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(GITHUB_TIMEOUT_MS),
    });
    if (!res.ok) {
      console.error(`[bug-reports] GitHub ${method} ${path} failed with ${res.status}`);
      return null;
    }
    return res;
  } catch (err) {
    console.error(`[bug-reports] GitHub ${method} ${path} error`, err);
    return null;
  }
}
