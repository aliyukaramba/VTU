-- Promo cards: optional run window, and a log of views and taps for the admin counts.
ALTER TABLE "promotions" ADD COLUMN IF NOT EXISTS "starts_at" timestamp with time zone;
ALTER TABLE "promotions" ADD COLUMN IF NOT EXISTS "ends_at" timestamp with time zone;

CREATE TABLE IF NOT EXISTS "promotion_events" (
  "id" text PRIMARY KEY NOT NULL,
  "promotion_id" text NOT NULL REFERENCES "promotions"("id") ON DELETE CASCADE,
  "user_id" text NOT NULL,
  "type" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "promotion_events_promo_type_idx" ON "promotion_events" ("promotion_id", "type");
