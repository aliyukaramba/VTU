-- Lets a customer reopen an unfinished wallet top-up (lib/payments/service.ts).
-- Run once in the Neon SQL editor before deploying the code that uses it.
ALTER TABLE "payments" ADD COLUMN IF NOT EXISTS "checkout_url" text;
