-- Daily scheduled announcements (lib/notifications/scheduled.ts).
-- Run once in the Neon SQL editor before deploying the code that uses it.
CREATE TABLE IF NOT EXISTS "scheduled_notifications" (
  "id" text PRIMARY KEY,
  "title" text NOT NULL,
  "body" text NOT NULL,
  "send_at" text NOT NULL,
  "enabled" boolean DEFAULT true NOT NULL,
  "last_sent_on" text,
  "created_by_user_id" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
