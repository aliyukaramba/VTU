-- Add BOLTNET to the provider_name enum (data purchases, selectable with DATA_PROVIDER=boltnet).
-- ADD VALUE cannot be undone in Postgres, so run this once, after 0003.
ALTER TYPE "public"."provider_name" ADD VALUE IF NOT EXISTS 'BOLTNET';
