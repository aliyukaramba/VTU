-- Server error grouping for the bug agent (lib/bug-reports/report.ts).
-- Run once in the Neon SQL editor before deploying the code that uses it.
CREATE TABLE IF NOT EXISTS "error_reports" (
  "fingerprint" text PRIMARY KEY NOT NULL,
  "scope" text NOT NULL,
  "message" text NOT NULL,
  "occurrences" integer DEFAULT 1 NOT NULL,
  "github_issue_number" integer,
  "first_seen" timestamp with time zone DEFAULT now() NOT NULL,
  "last_seen" timestamp with time zone DEFAULT now() NOT NULL
);
