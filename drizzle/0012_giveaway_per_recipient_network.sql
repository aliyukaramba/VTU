-- Giveaways can send to several networks. Each recipient now carries its own network and plan,
-- detected from the phone number. The giveaway-level network becomes optional, because a
-- multi-network giveaway has no single network. Older rows keep their values.
ALTER TABLE "giveaways" ALTER COLUMN "network" DROP NOT NULL;
ALTER TABLE "giveaway_recipients" ADD COLUMN IF NOT EXISTS "network" "network";
ALTER TABLE "giveaway_recipients" ADD COLUMN IF NOT EXISTS "service_product_id" text;
