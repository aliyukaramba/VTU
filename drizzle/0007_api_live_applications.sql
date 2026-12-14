-- Live API access: a business applies, and an admin approves it, before it can create LIVE keys.
-- Businesses that already have LIVE keys are approved automatically so nothing they use breaks.
-- Safe to run more than once. Run in the Neon SQL editor (drizzle/meta is missing, so migrations are applied by hand).

DO $$ BEGIN
  CREATE TYPE "api_live_application_status" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "api_live_applications" (
  "id" text PRIMARY KEY,
  "business_id" text NOT NULL,
  "status" "api_live_application_status" NOT NULL DEFAULT 'PENDING',
  "use_case" text NOT NULL,
  "requested_by_user_id" text NOT NULL,
  "reviewed_by_user_id" text,
  "review_note" text,
  "reviewed_at" timestamptz,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "api_live_applications_business_idx"
  ON "api_live_applications" ("business_id", "created_at");

INSERT INTO "api_live_applications" ("id", "business_id", "status", "use_case", "requested_by_user_id", "reviewed_at")
SELECT 'legacy_' || c."business_id", c."business_id", 'APPROVED',
       'Live keys issued before live access applications were introduced', 'system', now()
FROM "api_clients" c
JOIN "api_keys" k ON k."api_client_id" = c."id"
WHERE k."environment" = 'LIVE'
  AND NOT EXISTS (SELECT 1 FROM "api_live_applications" a WHERE a."business_id" = c."business_id")
GROUP BY c."business_id";
