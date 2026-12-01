-- Referral program: referral codes on users, SC coin wallets/ledger, and referrals.
-- SC is whole coins, 1 SC = ₦1.
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "referral_code" text;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "users_referral_code_unique" ON "users" USING btree ("referral_code");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "referrals" (
	"id" text PRIMARY KEY NOT NULL,
	"referrer_user_id" text NOT NULL,
	"referee_user_id" text NOT NULL,
	"status" text DEFAULT 'PENDING' NOT NULL,
	"reward_sc" integer DEFAULT 0 NOT NULL,
	"rewarded_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "sc_ledger" (
	"id" text PRIMARY KEY NOT NULL,
	"sc_wallet_id" text NOT NULL,
	"entry_type" text NOT NULL,
	"direction" text NOT NULL,
	"amount_sc" integer NOT NULL,
	"balance_after_sc" integer NOT NULL,
	"reference" text NOT NULL,
	"related_transaction_id" text,
	"description" text NOT NULL,
	"metadata" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "sc_wallets" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"balance_sc" integer DEFAULT 0 NOT NULL,
	"is_frozen" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "referrals_referee_unique" ON "referrals" USING btree ("referee_user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "referrals_referrer_idx" ON "referrals" USING btree ("referrer_user_id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "sc_ledger_reference_unique" ON "sc_ledger" USING btree ("reference");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "sc_ledger_wallet_idx" ON "sc_ledger" USING btree ("sc_wallet_id","created_at");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "sc_wallets_user_unique" ON "sc_wallets" USING btree ("user_id");
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "referrals" ADD CONSTRAINT "referrals_referrer_user_id_users_id_fk" FOREIGN KEY ("referrer_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "referrals" ADD CONSTRAINT "referrals_referee_user_id_users_id_fk" FOREIGN KEY ("referee_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "sc_ledger" ADD CONSTRAINT "sc_ledger_sc_wallet_id_sc_wallets_id_fk" FOREIGN KEY ("sc_wallet_id") REFERENCES "public"."sc_wallets"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "sc_wallets" ADD CONSTRAINT "sc_wallets_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "sc_wallets" ADD CONSTRAINT "sc_wallets_balance_non_negative" CHECK ("balance_sc" >= 0);
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "sc_ledger" ADD CONSTRAINT "sc_ledger_amount_positive" CHECK ("amount_sc" > 0);
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
