-- Merchant applications now ask for the owner's name and the shop address.
-- Run this in the Neon SQL editor after 0019. Safe to re-run.
ALTER TABLE "merchants" ADD COLUMN IF NOT EXISTS "owner_name" text;
ALTER TABLE "merchants" ADD COLUMN IF NOT EXISTS "shop_address" text;
