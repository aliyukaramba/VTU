-- Add TOPIFY to the payment_provider enum (the gateway for wallet funding).
-- ADD VALUE cannot be undone in Postgres, so run this once, after 0002.
ALTER TYPE "public"."payment_provider" ADD VALUE IF NOT EXISTS 'TOPIFY';
