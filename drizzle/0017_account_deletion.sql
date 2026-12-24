-- Account deletion: when a user asks to delete their account, this holds the date it will be carried out.
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "deletion_scheduled_at" timestamp with time zone;
