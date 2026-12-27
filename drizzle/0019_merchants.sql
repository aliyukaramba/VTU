-- Merchant accounts: customers approved to buy data at merchant prices.
-- Run this in the Neon SQL editor. Safe to re-run.
CREATE TABLE IF NOT EXISTS "merchants" (
  "id" text PRIMARY KEY NOT NULL,
  "user_id" text NOT NULL,
  "business_name" text NOT NULL,
  "status" text DEFAULT 'PENDING' NOT NULL,
  "data_discount_percent" integer DEFAULT 0 NOT NULL,
  "admin_note" text,
  "approved_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "merchants_discount_range" CHECK ("data_discount_percent" >= 0 AND "data_discount_percent" <= 100),
  CONSTRAINT "merchants_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT
);
CREATE UNIQUE INDEX IF NOT EXISTS "merchants_user_unique" ON "merchants" ("user_id");

CREATE TABLE IF NOT EXISTS "merchant_prices" (
  "id" text PRIMARY KEY NOT NULL,
  "merchant_id" text NOT NULL,
  "service_product_id" text NOT NULL,
  "price_kobo" bigint NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "merchant_prices_price_non_negative" CHECK ("price_kobo" >= 0),
  CONSTRAINT "merchant_prices_merchant_id_merchants_id_fk" FOREIGN KEY ("merchant_id") REFERENCES "merchants"("id") ON DELETE CASCADE,
  CONSTRAINT "merchant_prices_service_product_id_service_products_id_fk" FOREIGN KEY ("service_product_id") REFERENCES "service_products"("id") ON DELETE RESTRICT
);
CREATE UNIQUE INDEX IF NOT EXISTS "merchant_prices_merchant_product_unique" ON "merchant_prices" ("merchant_id", "service_product_id");
