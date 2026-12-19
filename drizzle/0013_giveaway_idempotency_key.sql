-- A Giveaway create request carries an Idempotency-Key, so a retried request returns the first Giveaway
-- instead of creating a second one. Older Giveaways have no key; NULLs never collide in a unique index.
ALTER TABLE "giveaways" ADD COLUMN IF NOT EXISTS "idempotency_key" text;
CREATE UNIQUE INDEX IF NOT EXISTS "giveaways_idempotency_unique" ON "giveaways" ("idempotency_key");
