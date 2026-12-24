-- Promo cards for the mobile home slider, managed by admins.
CREATE TABLE IF NOT EXISTS "promotions" (
  "id" text PRIMARY KEY NOT NULL,
  "title" text NOT NULL,
  "body" text DEFAULT '' NOT NULL,
  "image_url" text NOT NULL,
  "action_type" text NOT NULL,
  "action_target" text NOT NULL,
  "sort_order" integer DEFAULT 0 NOT NULL,
  "enabled" boolean DEFAULT true NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
