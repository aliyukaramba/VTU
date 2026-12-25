-- Saved numbers for quick repeat airtime and data purchases.
CREATE TABLE IF NOT EXISTS "beneficiaries" (
  "id" text PRIMARY KEY NOT NULL,
  "user_id" text NOT NULL,
  "nickname" text NOT NULL,
  "phone" text NOT NULL,
  "network" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS "beneficiaries_user_phone_uq" ON "beneficiaries" ("user_id", "phone");
