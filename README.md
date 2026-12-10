# VTU Platform

A Nigerian VTU platform: wallet-based purchases of mobile data, airtime, electricity and
cable TV, a Giveaway tool for sending data to many numbers at once, referrals with SC
credit, and a B2B API. It has a Next.js web app, an Expo mobile app (`mobile/`), and one
backend and database that both use.

| Service | Provider | Notes |
|---|---|---|
| Mobile data | SmartTeck (default) or Boltnet | `DATA_PROVIDER` picks one. SmartTeck's webhook settles its pending purchases. Boltnet is requeried by request_id |
| Airtime, electricity, cable TV | VTpass | Sandbox or live, set by `VTPASS_ENVIRONMENT` |
| Giveaway (bulk data) | SmartTeck | Data only, like the web |
| Wallet funding | Topify | `lib/payments/topify` |

Read "Known gaps" before you rely on anything. The provider integrations, the test suite and
CI have not been run against live services, and the notes say which parts are unverified.

## Stack

Next.js 14 (App Router) · TypeScript (strict) · PostgreSQL (Neon) · Drizzle ORM · Zod ·
NextAuth · argon2 · Tailwind CSS · Expo (React Native) for the mobile app.

## Architecture

```
app/                    Web pages (app/(app), app/(auth), app/(marketing), app/admin)
app/api/…               Route handlers. Thin: validate input, call lib/*, map errors
mobile/                 Expo app (see mobile/README.md)
lib/db/schema/*.ts      Drizzle schema, one file per area. Migrations in drizzle/
lib/auth/               NextAuth, password and transaction-PIN hashing, RBAC, 2FA
lib/wallet/             Wallet API (credit, debit, reserve, refund)
lib/ledger/             The only code allowed to change wallets.balanceKobo
lib/pricing/            Customer price from provider cost and margin
lib/providers/          VTUProvider interface, adapters, router
  smartteck/            SmartTeck client, data adapter, webhook handling
  vtpass/               VTpass adapter (airtime, electricity, cable)
lib/transactions/       Purchase flow: debit, call provider, settle
lib/giveaway/           Giveaway preview, create, batched processing
lib/reconciliation/     Settles purchases left pending by a provider
lib/payments/           Wallet funding (Topify)
lib/webhooks/           Outbound webhooks to business API clients
lib/security/           Phone normalisation, encryption at rest, audit log
lib/rate-limit/         Rate limiter (Redis if REDIS_URL is set, otherwise in memory)
```

The rule the system is built on: the `wallet_ledger` table is the source of truth for a
balance. Providers and the frontend never calculate one.

## Getting started

```bash
npm install
cp .env.example .env.local    # fill in the values; lib/env.ts refuses to boot without the required ones
npm run db:migrate            # apply the migrations in drizzle/, and read them first
npm run db:seed               # roles, permissions and the provider rows (SMARTTECK, VTPASS)
npm run dev
```

First-run order matters:

1. Sign up through the app, then make yourself an admin. There is deliberately no HTTP
   route that does this: `npm run db:make-admin -- you@example.com`.
2. Open **Admin → Pricing** and press **Sync plans**. Plans from the providers arrive
   unpriced and cannot be sold until you set a price. The sync never guesses a margin.
3. Set a price on each plan you want to sell.
4. Set `CRON_SECRET` in Vercel, then add `APP_URL` and `CRON_SECRET` as GitHub repository
   secrets so the scheduled jobs run (see "Scheduled jobs").
5. Register the SmartTeck webhook (see "SmartTeck webhook").

## Environment variables

`.env.example` lists every variable with a comment. These are the ones that matter most:

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Postgres connection string |
| `NEXT_PUBLIC_APP_URL`, `APP_URL`, `APP_NAME` | Public URL, and the name used in emails and authenticator apps |
| `NEXTAUTH_SECRET`, `JWT_SIGNING_SECRET`, `PIN_HASH_PEPPER`, `ENCRYPTION_KEY` | Secrets. Set each to a unique random value |
| `CRON_SECRET` | Bearer token for the scheduled job routes |
| `SMARTTECK_API_BASE_URL` | SmartTeck host. Defaults to `https://app.lalita.ng` |
| `SMARTTECK_API_TOKEN` | SmartTeck API token (dashboard → Developer Settings → API Access → Generate API Token; shown once) |
| `SMARTTECK_WEBHOOK_SECRET` | Secret for verifying SmartTeck webhooks (dashboard → Developer Settings → Webhooks) |
| `SMARTTECK_REQUEST_TIMEOUT_MS` | Request timeout. Defaults to 15000 |
| `VTPASS_ENVIRONMENT` | `sandbox` or `live` |
| `VTPASS_API_KEY`, `VTPASS_PUBLIC_KEY`, `VTPASS_SECRET_KEY` | VTpass credentials. Live needs your server IP whitelisted by VTpass |
| `TOPIFY_PUBLIC_KEY`, `TOPIFY_SECRET_KEY`, `TOPIFY_WEBHOOK_SECRET` | Wallet funding |
| `REDIS_URL` | Optional. Shared rate limits across instances |
| `WEBHOOK_SIGNING_SECRET` | Signs outbound webhooks to business API clients |
| `RESEND_API_KEY`, `EMAIL_FROM` | Email codes and password reset |
| `SMS_PROVIDER_API_KEY`, `SMS_SENDER_ID`, `SMS_BASE_URL`, `SMS_CHANNEL` | SMS codes (see "Setting up Termii") |
| `REQUIRE_ADMIN_2FA` | `true` makes staff set up two-factor sign-in before using the admin |
| `MAX_CONCURRENT_PROVIDER_REQUESTS` | Concurrency cap for Giveaway batches |

## Products and providers

### Mobile data: SmartTeck

`lib/providers/smartteck` calls SmartTeck's data endpoints (docs.smartteck.ng/docs/v1):

- **Plans:** `GET /api/data_plans`. Plans are synced into `service_products`. A plan whose
  provider changes is paused, not sold.
- **Purchase:** `POST /api/data/{reference}`. Our transaction reference is sent as the
  path reference, so a retry can't buy twice. Network codes: 1 MTN, 2 Glo, 3 9mobile, 4 Airtel.
- **Outcomes:** `successful` is a success. `failed` is a failure, and the wallet is refunded.
  A 422 with no purchase record (validation, insufficient balance, limits) is also a failure
  and is refunded. A timeout or a 5xx leaves the purchase pending, and reconciliation handles it.
- **Pending purchases:** SmartTeck has no status lookup. Pending purchases settle when
  SmartTeck's webhook arrives. Reconciliation keeps the purchase pending and, after five
  attempts, raises a risk event for an admin.
- **Rate limit:** SmartTeck allows 30 requests a minute.

### Airtime, electricity and cable TV: VTpass

`lib/providers/vtpass` handles these services. Electricity and cable TV verify the customer
name before payment. Setup and sandbox steps are in `VTPASS-INTEGRATION.md`.

### Routing

`lib/providers/router.ts` maps each service to a provider. It is the only place that does.
ClubKonnect and Amigo have been removed. The database `provider_name` enum still contains
`AMIGO`, `CLUBKONNECT` and `MOCK`; they are unused, and removing enum values needs a migration.

## SmartTeck webhook

SmartTeck posts transaction events to `POST /api/webhooks/smartteck`.

- **Setup:** register `https://<your-domain>/api/webhooks/smartteck` in the SmartTeck
  dashboard (Developer Settings → Webhooks), and set `SMARTTECK_WEBHOOK_SECRET` to the
  secret shown there.
- **Verification:** SmartTeck sends `X-Webhook-Signature: sha256=<hex>` and
  `X-Webhook-Timestamp`. The signature is HMAC-SHA256 over `${timestamp}.${rawBody}`. The
  check runs on the raw body before any JSON is parsed. Requests older than five minutes are
  rejected.
- **Events handled:** `transaction.success` and `transaction.failed`. They settle a pending
  single purchase, or a pending Giveaway recipient, identified by SmartTeck's reference (`DT…`).
  An event for a purchase that is already settled is ignored. A failed purchase is refunded
  once, to the wallet it was debited from. `transaction.pending`, `transaction.refunded` and
  `transaction.status_update` are acknowledged and ignored.
- **Retries:** the route returns 500 if settlement fails, so SmartTeck retries the event.

Tests for the signature check are in `lib/providers/smartteck/webhook.test.ts`.

## Transaction PIN, referrals and SC

- **Transaction PIN:** once a user sets a PIN, mobile purchases ask for it every time. The
  web's airtime, data, electricity and cable purchases don't ask yet. Giveaways ask for the
  PIN above `giveawayPinThresholdKobo` on both web and mobile. A PIN is hashed with argon2
  and a server pepper. Purchase PIN attempts are limited to 10 per user per 5 minutes.
- **Referrals:** every user has a referral code, and a new user can enter one at sign-up. A
  referrer earns SC when the referred user makes a first purchase, at the reward set in
  admin settings. `GET /api/referrals/me` returns the code, balance, and stats. The admin
  referrals page lists them.
- **SC:** 1 SC = ₦1. SC can pay part of an airtime or data purchase on web and mobile. It
  can't pay for electricity or cable. The portion paid in SC is refunded to SC, not to cash.
  A frozen SC balance can't be spent.

## Giveaway

Send one data plan to a list of numbers. It is available on web and mobile and supports data
only.

1. **Preview** (`lib/giveaway/preview.ts`) parses and de-duplicates the pasted numbers and
   checks the total against the wallet. It writes nothing.
2. **Create** (`lib/giveaway/create.ts`) parses the list again on the server, so the total
   is never taken from the client. In one database transaction it creates the giveaway and
   recipients, and reserves the full amount. If the funds are short, nothing is created.
3. **Process** (`lib/giveaway/process.ts`) claims a batch of pending recipients with
   `FOR UPDATE SKIP LOCKED`, so concurrent calls can't double-send. Each recipient settles
   as a success (charged), a failure (released, not charged), or pending (left for
   the webhook or reconciliation).
4. **Reconciliation** settles recipients left pending. For SmartTeck, that's the webhook.

The mobile progress screen calls the process route until the giveaway reaches a final state.
Reopening the app does not resume it. There is no list of past giveaways on mobile, and the
web has none either.

## Business API (v1)

- `POST /api/v1/data/purchase`, `POST /api/v1/airtime/purchase`: require
  `Authorization: Bearer <key>` and an `Idempotency-Key` header. Retries with the same key
  are safe, including two concurrent requests (`lib/transactions/idempotency-guard.ts`).
- `GET /api/v1/data/plans`, `GET /api/v1/wallet`, `GET /api/v1/transactions/:id`.
- Every route is scoped to the business that made the request. A transaction belonging to
  another business returns 404, not 403.
- Outbound webhooks (`transaction.success`, `.failed`, `.pending`, `wallet.low_balance`) are
  HMAC-SHA256 signed and retried with backoff (1 minute up to 24 hours, six attempts).
  `wallet.low_balance` is sent after a purchase when the balance drops low, at most once every
  six hours per business.

## Scheduled jobs

`vercel.json` contains no cron entries. Vercel's Hobby plan rejects any schedule more frequent
than daily, and that fails the deployment. A GitHub Actions workflow (`.github/workflows/cron.yml`)
calls these routes with `Authorization: Bearer $CRON_SECRET`:

- `/api/internal/cron/frequent` (every 5 minutes): purchase and Giveaway reconciliation,
  the Giveaway processing sweep, recovery of stale `PROCESSING` transactions, webhook
  retries, and provider health checks.
- `/api/internal/cron/hourly`: the plan sync and log pruning.

Add `APP_URL` (no trailing slash) and `CRON_SECRET` as GitHub repository secrets. GitHub
scheduled workflows can run a few minutes late, and they pause after 60 days without repository
activity. If you move to Vercel Pro, you can put the schedules in `vercel.json` under `"crons"`.

Cron routes and the Giveaway batch route set `maxDuration = 60`. That is a conservative
number. Check `vercel.com/docs/functions/limitations` for your plan, and raise it if batches
time out.

## Accounts, security and support

- **Verification:** email and phone codes are six digits, valid for 5 to 10 minutes, and
  derived with an HMAC. Wrong tries (five per 15 minutes) and resends (one a minute, five an
  hour) are limited through `audit_logs`. Verifying the email makes a new account active.
  Purchases are not blocked before verification. Without `RESEND_API_KEY` and
  `EMAIL_FROM`, production shows "We can't send verification codes right now". In development
  the code is printed to the server console.
- **Forgot password:** enter your email, get a code, and choose a new password. A code works
  once and stops working when the password changes. Five wrong codes lock resets for that
  account for a while. A reset does not turn off two-factor sign-in or end open sessions (they
  are seven-day JWTs).
- **Two-factor sign-in (TOTP):** turned on from `/profile`. You get eight single-use recovery
  codes. The secret is stored encrypted in `users.two_factor_secret`. Five wrong codes in 15
  minutes lock sign-in for that account for a while. Set `REQUIRE_ADMIN_2FA=true` to make
  staff set it up before using the admin. If a phone is lost, another admin with the team
  permission can reset it, or run `npm run db:reset-2fa -- their@email.com`.
- **Friendly errors:** API routes return plain-English messages (`lib/http/`). Screens use
  `safeFetch` and `friendlyError` (`lib/errors/`).
- **Support:** tickets are a threaded conversation between the customer and admin
  (`support_ticket_messages`). The admin side shows the linked transaction.

## Admin

Pages under `app/(app)/admin`: analytics, transactions (search, filters, CSV export, refund and
requery actions), providers and health, pricing and plan sync, users, businesses and API
clients, wallets, adjustments, withdrawals, referrals, risk review, support, team and
permissions, audit log, and settings. Settings include maintenance mode, a per-service pause
switch, and the limits for funding, daily spend, hourly transactions, Giveaway size and the PIN
threshold. These are enforced inside the purchase engines before any money moves.

Transaction export is limited to 20,000 rows and 10 exports per 10 minutes per admin. Each
export is written to the audit log.

## Mobile app

`mobile/` is an Expo (React Native) app for Android and iOS that uses the same backend. See
`mobile/README.md` for setup, configuration and the feature list.

## Testing and CI

- `npm run test`: unit tests for the pure logic (money, phone handling, Giveaway
  de-duplication, concurrency, references, the webhook signature, and the rest).
- `npm run typecheck` and `npm run lint`.
- `.github/workflows/ci.yml` runs lint, typecheck, tests and build on each push and pull
  request. The workflow has not been run in the environment this code was written in.

## Known gaps

- **Provider behaviour is unverified against live services.** The SmartTeck request and
  response shapes come from its documentation. The sample responses weren't available in full,
  so the field mapping (`data` wrapper, `ident`, `Status`, `amount` as the provider cost) must be
  checked with one real purchase. VTpass has not been run against its live API either.
- **SmartTeck's webhook payload** was read from the event summaries, not the full examples.
  Check a real `transaction.success` and `transaction.failed` event before going live.
- **Giveaway and webhook PIN attempts** are not limited by the per-user PIN limiter. The
  Giveaway route does its own rate limit only.
- **Web purchases don't ask for a transaction PIN.** This is intentional for now. Mobile and
  Giveaways do.
- **`userHasPlatformPermission`** in `lib/auth/rbac.ts` checks only that a platform role exists.
  It does not join `permissions.key`, so permissions are coarser than the names suggest.
- **Not built:** email and SMS delivery without provider accounts, push notifications, a
  PWA, a Moniepoint adapter, device or IP anomaly detection, a mobile admin, and a list of past
  giveaways in the app.
- **Migrations** `0000` to `0003` are committed. Read each SQL file before you run it in a
  new environment.

## Before you go live

1. Make one real SmartTeck purchase and one webhook round-trip. Check the response and
   webhook shapes against the code (see "Known gaps").
2. Set `VTPASS_ENVIRONMENT=sandbox` until VTpass sandbox purchases work end to end. Then switch
   to `live`, and whitelist your server IP with VTpass.
3. Set every secret to a unique random value: `ENCRYPTION_KEY`, `PIN_HASH_PEPPER`,
   `NEXTAUTH_SECRET`, `JWT_SIGNING_SECRET`, `CRON_SECRET`, `SMARTTECK_WEBHOOK_SECRET`.
4. Review every migration in `drizzle/` before running it.
5. Load-test the wallet debit path. It takes a row lock per transaction, so know the ceiling per
   wallet before a large Giveaway runs.
