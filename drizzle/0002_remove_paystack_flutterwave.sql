-- Remove the PAYSTACK and FLUTTERWAVE values from the payment_provider enum.
-- MONIEPOINT stays. Postgres cannot drop enum values, so the type is recreated.
--
-- Safety: the migration stops if any payment or payment event still uses a
-- removed value. It never deletes or rewrites those rows, so that data can be
-- reviewed first.
--> statement-breakpoint
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "payments" WHERE "provider"::text IN ('PAYSTACK', 'FLUTTERWAVE'))
     OR EXISTS (SELECT 1 FROM "payment_events" WHERE "provider"::text IN ('PAYSTACK', 'FLUTTERWAVE')) THEN
    RAISE EXCEPTION 'Cannot remove PAYSTACK/FLUTTERWAVE from payment_provider: rows still reference them';
  END IF;
END $$;
--> statement-breakpoint
ALTER TYPE "public"."payment_provider" RENAME TO "payment_provider_old";
--> statement-breakpoint
CREATE TYPE "public"."payment_provider" AS ENUM('MONIEPOINT');
--> statement-breakpoint
ALTER TABLE "payments" ALTER COLUMN "provider" TYPE "public"."payment_provider" USING "provider"::text::"public"."payment_provider";
--> statement-breakpoint
ALTER TABLE "payment_events" ALTER COLUMN "provider" TYPE "public"."payment_provider" USING "provider"::text::"public"."payment_provider";
--> statement-breakpoint
DROP TYPE "public"."payment_provider_old";
