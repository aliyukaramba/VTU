-- Which device or channel a purchase came from (ANDROID_APP, IOS_APP, IPHONE_WEB, ANDROID_WEB, DESKTOP_WEB, API, OTHER).
-- Null for rows created before this migration, and for giveaway recipients. Analytics show those as UNKNOWN.
ALTER TABLE "transactions" ADD COLUMN IF NOT EXISTS "channel" text;
CREATE INDEX IF NOT EXISTS "transactions_channel_created_idx" ON "transactions" USING btree ("channel","created_at");
