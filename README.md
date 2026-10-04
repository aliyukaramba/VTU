# VTU Platform

A Nigerian VTU / digital services platform: wallet-based purchases of mobile
data (via Amigo), with the architecture in place to add airtime,
electricity, cable, a Giveaway bulk-send feature, and a B2B API.

This README is deliberately honest about what's real vs. scaffolded —
read "Phase status" before assuming anything works end-to-end.

## Stack

Next.js 14 (App Router) · TypeScript (strict) · PostgreSQL (Neon) ·
Drizzle ORM · Zod · NextAuth · argon2 · Paystack · Tailwind CSS

## Getting started

```bash
npm install
cp .env.example .env.local    # fill in every value — lib/env.ts refuses to boot otherwise
npm run db:generate           # generate SQL from lib/db/schema/*.ts — READ the output
npm run db:migrate
npm run db:seed               # roles, permissions, provider rows
npm run dev
```

**First-run order matters — the system has bootstrap dependencies:**

1. Sign up through the app, then make yourself an admin (there is
   deliberately no HTTP route that can do this):
   `npm run db:make-admin -- you@example.com`
2. Open **Admin → Pricing** and press **Sync plans**. This pulls the
   provider's live catalogue. New plans arrive **unpriced** and cannot be
   sold until you set a price — the sync never guesses a margin.
3. Set a price on each plan you want to sell.
4. Set `CRON_SECRET` in Vercel, then add `APP_URL` and `CRON_SECRET` as GitHub
   repo secrets so `.github/workflows/cron.yml` can run the scheduled jobs (plan
   sync, reconciliation, health checks, webhook retries).

Run tests (pure-logic unit tests only at this stage — no DB/network required;
`.env.test` supplies dummy values so `lib/env.ts`'s validation doesn't block
module imports during tests):

```bash
npm run test
```

**I could not actually run `npm install` or `npm run test` in the environment
this was built in (no network access) — the test suite has never executed.**
Run it yourself before trusting it; if something doesn't compile, it's real
feedback I never got a chance to see.

## Architecture

```
app/api/…              Route Handlers (thin — validate input, call lib/*, map errors)
lib/db/schema/*.ts      Drizzle schema, one file per domain area
lib/auth/               NextAuth config, password + transaction-PIN hashing, RBAC
lib/wallet/             Public wallet API (credit/debit/reserve/adjust/transfer)
lib/ledger/             The ONE place allowed to mutate wallets.balanceKobo
lib/pricing/            Resolves customer-facing price from provider cost + margin
lib/providers/          VTUProvider interface + adapter (amigo only) + router
lib/payments/           PaymentProvider interface + adapters (paystack)
lib/transactions/       Orchestration: debit → call provider → resolve outcome
lib/reconciliation/     Requeries providers for PENDING_RECONCILIATION transactions
lib/security/           Phone normalization, encryption-at-rest, audit logging
lib/rate-limit/         Redis-backed rate limiter (falls back to in-memory in dev)
```

The financial invariant the whole system is built around (spec's own
words): **the immutable `wallet_ledger` table is the source of truth for
a customer's balance — never a provider, never a frontend calculation.**

## Phase status

| Phase | What | Status |
|---|---|---|
| 1 | Project architecture | Done |
| 2 | Database schema | Done — all ~30 tables from the spec exist in `lib/db/schema/` |
| 3 | Auth / RBAC | Mostly done — see "Known gaps" below |
| 4 | Wallet + immutable ledger | Done, with tests on the pure money math |
| 5 | Payment integration | Paystack only; Flutterwave/Moniepoint adapters not written |
| 6 | Provider abstraction | Done — `VTUProvider` interface + router (Amigo is the only provider) |
| 7 | Amigo Data API integration | Done, **with a field-name caveat — see below** |
| 8 | Data purchase | Done, end-to-end (debit → provider call → success/fail/reconcile) |
| 9 | Giveaway | Done — preview, atomic fund reservation, batched concurrency-limited processing, per-recipient reconciliation |
| 10–12 | Airtime / Electricity / Cable | **Disabled.** The generic purchase engine is still in the code, but Amigo is data-only and there is no provider behind these services (see "Provider scope") |
| 13–14 | Business API + API keys/webhooks | Done — API-key auth, per-endpoint permissions, Idempotency-Key handling (incl. the concurrent-race case), HMAC-signed webhook dispatch with backoff retry |
| 15 | Admin | Partial — provider health, transaction list/investigation, manual refunds, pricing management, risk review as API routes. No admin UI, no user/business management yet |
| 16 | Reconciliation hardening | Done — stale-`PROCESSING` recovery for both single purchases and Giveaway recipients (see below) |
| 17 | Fraud/risk controls | Partial — hourly transaction velocity + daily spend limits, logged to `risk_events`, admin review/resolve endpoint. No device/session/IP anomaly detection, no step-up verification, no transaction-PIN enforcement wired into routes yet (the hashing exists in `lib/auth/pin.ts`, nothing calls it) |
| 18 | Testing | Partial — unit tests only, for every pure-logic module (money math, phone/dedup, concurrency pool, reference generation, webhook signatures, TTL cache). No integration/e2e tests — those need a real database and were out of reach in this environment (no network access) |
| 19 | Performance | Partial — a TTL-cached pricing lookup (30s, invalidated on admin update) in front of the highest-traffic query; cursor-based pagination on admin transaction listing. No CDN/edge caching, no query-level load testing |
| 20 | Deployment | Partial — `vercel.json` cron schedule, `/api/health` endpoint, strict env validation, GitHub Actions CI (untested — see below). No staging/preview-specific config |
| — | Consumer + admin UI | Done for the core flows plus public marketing pages (see "UI" below) |

### What Phase 16 actually closes

A real gap from the last round: if a serverless invocation dies *between* debiting a wallet and calling the provider (function timeout, deploy, crash), the transaction was stuck in `PROCESSING` forever — invisible to the reconciler, which only looks at `PENDING_RECONCILIATION`. `lib/reconciliation/stale.ts` now sweeps anything stuck in `PROCESSING` past 10 minutes:
- **Single purchases** promote to `PENDING_RECONCILIATION` (we don't know if the provider was called, so let the normal reconciler requery it).
- **Giveaway recipients** revert to `PENDING` instead (a fresh provider attempt reusing the same idempotency key is safer than reconciling an attempt that may never have happened).

Closed in Phase 5 of the admin work: if the provider has no record of the reference (or stays inconclusive), the reconciler counts each attempt and after 5 raises one `STUCK_TRANSACTION` risk event for an admin. From the transaction page an admin can requery the provider, refund, or mark it delivered after checking the provider's own records. Refunds are also now blocked when the transaction was already refunded by any path, and go back to the wallet that was actually debited.

### Provider scope — Amigo only

Amigo is the only provider and sells **data only**. The ClubKonnect and mock
provider code has been deleted (`lib/providers` now holds Amigo alone), and the
airtime, electricity and cable pages/API routes are disabled (pages redirect to
`/dashboard`; APIs return 503). To add a provider back, implement `VTUProvider`,
register it in `lib/providers/router.ts`, and restore those routes.

- `npm run db:seed` registers only `AMIGO`, and removes any older provider rows
  that nothing refers to. A provider that has transactions or plans against it is
  kept, so history never points at a missing row; the admin Providers page hides
  any row without an adapter in code.
- The other names (`CLUBKONNECT`, `MOCK`, ...) still exist in the `provider_name`
  database enum. That is harmless, and removing values from a Postgres enum needs
  a migration, so it was left alone.
- Payment gateways (Paystack, Flutterwave) are a separate thing and were not touched.


### Business API (v1) quick reference

- `POST /api/v1/data/purchase`, `POST /api/v1/airtime/purchase` —
  require `Authorization: Bearer <key>` and an `Idempotency-Key` header.
  The same idempotency key is safe to retry, including two concurrent
  requests racing each other (`lib/transactions/idempotency-guard.ts`).
- `GET /api/v1/data/plans`, `GET /api/v1/wallet`, `GET /api/v1/transactions/:id`
- Every route is scoped to the authenticated business only — a
  transaction belonging to a different business returns 404, not 403,
  so existence is never confirmed to the wrong caller.
- Webhooks fire for `transaction.success` / `.failed` / `.pending` via
  `lib/webhooks/dispatch.ts`, HMAC-SHA256 signed, retried on a backoff
  schedule (1m → 24h, 6 attempts) by the `retry-webhooks` cron.

### How the Giveaway engine works

`lib/giveaway/preview.ts` → `create.ts` → `process.ts` → `reconciliation/giveaway.ts`:

1. **Preview** parses and dedupes the pasted/CSV recipient list (same
   phone-normalization logic as the unit tests), computes the total, and
   checks it against the wallet balance — no writes yet.
2. **Create** re-parses server-side (never trusts a client-computed
   total) and, in one `db.transaction`, creates the `giveaways` +
   `giveaway_recipients` rows AND reserves the full amount via a single
   `RESERVATION_HOLD` ledger entry. If funds are insufficient, nothing
   is created.
3. **Process** claims a bounded batch of `PENDING` recipients with
   `FOR UPDATE SKIP LOCKED` (safe to call concurrently — a client poll
   racing the cron sweep just splits the work), then runs them through
   `runWithConcurrencyLimit` capped at `MAX_CONCURRENT_PROVIDER_REQUESTS`.
   Each recipient settles to SUCCESS (release-then-debit, with its own
   `transactions` row), FAILED (release only — never charged), or
   `PENDING_RECONCILIATION` (reservation left untouched).
4. **Reconciliation** requeries the provider for anything still
   `PENDING_RECONCILIATION` and only then resolves it — exactly the
   same "never refund on a timeout alone" discipline as the single
   data-purchase flow.

`vercel.json` deliberately contains **no crons**. Vercel's Hobby plan
only allows cron jobs that run once per day, and any more frequent
expression (including `*/5 * * * *` and `0 * * * *`) fails the deployment
outright, which shows up as "no production deployment". Scheduling is done
by a GitHub Actions workflow instead (`.github/workflows/cron.yml`), which
calls two fan-out routes with `Authorization: Bearer $CRON_SECRET`:
- `/api/internal/cron/frequent` (every 5 min) — data + Giveaway
  reconciliation, the Giveaway processing sweep, stale-`PROCESSING`
  recovery, webhook retries, provider health checks.
- `/api/internal/cron/hourly` — the plan sync, health-log pruning.

Add two repository secrets in GitHub: `APP_URL` (e.g.
`https://your-app.vercel.app`, no trailing slash) and `CRON_SECRET` (same
value as the Vercel env var). Any other external scheduler (cron-job.org,
Upstash QStash) works the same way. If you upgrade to Vercel Pro you can
move the schedules back into `vercel.json` under `"crons"`; Vercel then
sends `CRON_SECRET` as the Bearer token automatically. Each standalone
route (`reconcile-data`, `process-giveaways`, etc.) still exists if you
want split jobs.

Every cron route and the client-triggered Giveaway batch processor
(`/api/giveaways/[id]/process`) now declares `export const maxDuration
= 60`. I want to flag that this number is a conservative floor, not a
verified ceiling: Vercel's documented limits for this vary by source —
some current docs say Hobby's default *and* max is 300s, others say
60s without a newer feature called Fluid Compute enabled, and Pro's
own limit has apparently moved over time too. 60s works without
needing to know which of those is currently true for your account, but
if a batch is timing out under real provider latency, raise this
number and check `vercel.com/docs/functions/limitations` directly for
what your plan actually allows today — don't trust a fixed number
written into this file.

## UI

The full consumer app now exists under `app/(app)/`: Home, Data/Airtime/
Electricity/Cable purchase flows, the Giveaway flow (paste recipients →
live preview → confirm → polling progress → receipt), Wallet + funding,
Activity + per-transaction receipts, Settings (profile + transaction
PIN), Support tickets, Business mode (create a business, generate API
clients/keys), and a minimal Admin section (provider health, transaction
investigation with a refund action, risk event review, pricing).

Design direction follows the spec's own brief (iOS-style glassmorphism,
floating bottom nav) rather than deviating from it, with a specific
palette (deep indigo/near-black base, warm gold accent, emerald for
success states — deliberately not the generic terracotta/purple
gradient look) and Space Grotesk (tabular numerals for money) + Manrope.
Not pixel-audited against a real device — check safe-area handling and
touch targets on an actual phone before shipping.

**This round:** support ticket replies — a real threaded conversation
(`support_ticket_messages`, a new table) between customer and admin,
with status transitions that make sense (a customer reply on a
resolved ticket reopens it; an admin reply moves it to "awaiting
customer"), and the admin side shows the linked transaction inline.

Also: customer-name verification before electricity/cable purchases.
This is a real safety feature, not just a nice-to-have — pay into the
wrong meter or smartcard and that money is genuinely difficult to get
back. The `VTUProvider` interface now has `verifyElectricityCustomer`/
`verifyCableCustomer`; the UI requires a successful verification (or an
explicit "not supported by this provider" acknowledgment) before the
Pay button enables. These screens are currently disabled along with
electricity and cable (see "Provider scope").

Also: an analytics dashboard at `/admin/analytics` (spec §51) — revenue,
gross profit, provider cost, active users, wallet funding, refunds,
Giveaway volume, API request count, filterable by today/7/30/90 days
or all time.

**This round:** admin user & business management (search, view, suspend/
reinstate a user, freeze/unfreeze either a user's or a business's wallet,
verify a business — all through `/admin/users` and `/admin/businesses`,
all audit-logged), an audit-log viewer at `/admin/audit-logs`, a
Flutterwave payment adapter alongside Paystack (config-switchable via
`PRIMARY_PAYMENT_PROVIDER`, same pattern as the VTU provider router),
and the `wallet.low_balance` webhook event, which now actually fires —
checked after every B2B purchase, debounced 6 hours per business so it
doesn't spam on every transaction while the balance stays low.

One thing to know about the Flutterwave client specifically: their API
uses **naira**, not kobo, unlike Paystack — the conversion is isolated
inside `lib/payments/flutterwave/provider.ts` so the rest of the
codebase never has to think about it, but it's exactly the kind of
detail that's easy to get backwards, so I'd verify it against a real
sandbox response before trusting it with money.

**This round:** admin-configurable settings — maintenance mode, a
per-service (Data/Airtime/Electricity/Cable/Giveaway) pause switch, and
tunable limits (funding, daily spend, hourly transaction count, Giveaway
recipient cap and PIN threshold), all enforced *inside* the purchase
engines before any debit — not just hidden in the UI. A paused Giveaway
holds cleanly mid-flight rather than erroring: reserved funds stay
reserved and a cron resumes it once the service is back. The dashboard
shows customers a truthful notice when something is paused.

Also added: wallet withdrawals, off by default and gated on a setting a
compliance decision must turn on. A request debits the wallet
immediately (so the money can't be spent twice while pending); rejecting
one refunds it in the same DB transaction as the status change, so a
rejection can never take money without giving it back. One admin cannot
pay out or reject their own withdrawal.

Also fixed two real bugs found while building this: the seed script's
`ON CONFLICT (key)` on `permissions` had no unique index to target
(would have failed on first run), and the business dashboard showed the
wallet balance and API-client section to every accepted team member
regardless of role — both are now gated on the actual permission.

**Earlier round:** saved recipient groups with CSV import/export and
"use for Giveaway" (`/groups`), favorites, an in-app notification center
(written on purchase success/failure, wallet funding, and Giveaway
completion), public marketing pages + robots/sitemap/OpenGraph, business
team invites with accept flow, a least-privilege permission picker on API
keys (server-enforced to the three permissions `/api/v1` actually
checks), webhook management with a one-time signing secret, a live
provider-plan sync, and provider health monitoring.

**Still genuinely NOT built:**
- Email / SMS / push notifications (in-app only — needs a provider account).
- Wallet withdrawals and wallet-to-wallet transfer UI (ledger supports
  transfers; nothing exposes them).
- The `wallet.low_balance` webhook event exists in the enum but is never
  fired.
- Admin: nothing left on this list — see below.
- Moniepoint payment adapter — deliberately skipped rather than added as
  a third unverified template. Two adapters already demonstrate the
  pattern (`lib/payments/router.ts`); a third with no real docs behind
  it either would mostly add surface area to audit, not capability.
- PWA offline support (service worker) — also deliberately skipped.
  A wallet app showing stale cached balances or letting someone queue a
  purchase while offline is a correctness risk, not a nice-to-have; the
  manifest and icon are real, "offline-capable" is not, and I'd rather
  say that plainly than ship a service worker that caches something
  financial by accident.
- Device/session/IP anomaly detection and step-up verification beyond
  the transaction PIN on large Giveaways.

## CI

`.github/workflows/ci.yml` runs lint → typecheck → unit tests → build
on every push/PR. **This has never actually executed** — same caveat as
everywhere else in this README: no network access in the environment
this was built in, so npm packages were never installed and this
workflow's correctness is unverified. The step names and env vars match
`package.json`'s scripts and `lib/env.ts`'s schema as closely as I could
get them without being able to run it.

## Known gaps (don't assume these work)

- **Amigo response field names are unverified.** `lib/providers/amigo/client.ts`
  documents Amigo's endpoints exactly as specified, but the *response*
  field names (`reference`, `amount_charged`, `status`, etc.) and whether
  amounts are naira or kobo are my best-effort mapping of the prose
  description in the integration spec — I could not fetch Amigo's live
  API docs or a sandbox response to confirm the exact JSON shape. **Do
  not go live without hitting the Amigo sandbox and diffing a real
  response against `AmigoDataPurchaseResponse` / `AmigoStatusResponse` /
  `AmigoWalletResponse`.**
- **`userHasPlatformPermission` in `lib/auth/rbac.ts` is a stub.** It
  checks that the user has *some* platform role but doesn't yet join on
  `permissions.key` correctly — finish this once you're ready to gate
  real admin routes.
- **No queue/worker for Giveaway processing.** The schema and the
  concurrency-limit config (`MAX_CONCURRENT_PROVIDER_REQUESTS`) exist,
  but nothing yet fans a Giveaway out to N provider calls — that's
  Phase 9.
- **Cron jobs run from GitHub Actions, not Vercel** (Hobby plan limit) and
  need `CRON_SECRET` set in Vercel plus `APP_URL` / `CRON_SECRET` set as
  GitHub repo secrets. GitHub scheduled workflows can be delayed a few
  minutes under load and are paused after 60 days of repo inactivity.
- **No stale-`PROCESSING` recovery.** If a Giveaway batch's serverless
  invocation is killed mid-flight (timeout, crash), recipients claimed
  into `PROCESSING` but never settled will sit there — nothing currently
  sweeps `PROCESSING` recipients older than N minutes back to `PENDING`
  or into reconciliation. Worth adding before real traffic.
- **No migrations have been generated or run against a real database** —
  this was built without network access, so `npm run db:generate` has
  never actually been executed against these schema files. Run it first
  thing and read the generated SQL before trusting it.

## Before you go live

1. Verify every Amigo response shape against their sandbox (see above).
2. Generate and review migrations (`npm run db:generate`) — read the SQL,
   don't just run it.
3. Set every secret in `.env.example` to a real, unique value — especially
   `ENCRYPTION_KEY`, `PIN_HASH_PEPPER`, `NEXTAUTH_SECRET`, `JWT_SIGNING_SECRET`.
4. Confirm `AMIGO_ENVIRONMENT=test` end-to-end before ever setting `live`.
5. Load-test the wallet debit path — it takes a row lock per transaction
   (`SELECT ... FOR UPDATE`), so understand your concurrency ceiling per
   wallet before a viral Giveaway hits it.


## Profile, verification and friendly errors

- **Profile** (`/profile`): edit name, date of birth and address, change password, and verify email and phone. Linked from More, the dashboard avatar and Settings.
- **Verification codes** are derived with an HMAC (no extra table): six digits, valid for 5-10 minutes, tied to one user, one channel and one address. Wrong tries (5 per 15 minutes) and resend limits (1 per minute, 5 per hour) are counted in `audit_logs`, so they hold across server instances. Verifying the email moves a new account from `PENDING_VERIFICATION` to `ACTIVE`. Purchases are not blocked on verification.
- **To send real codes**, set `RESEND_API_KEY` and `EMAIL_FROM` (a domain verified in Resend) for email, and `SMS_PROVIDER_API_KEY` and `SMS_SENDER_ID` for SMS. In production with neither set, requesting a code shows "We can't send verification codes right now". In development the code is printed to the server console. The SMS adapter (`lib/verification/delivery.ts`) targets Termii; its request matches Termii's published docs but it has **not** been run against a live account, so send yourself a test code first.
- **Friendly errors:** API routes return plain-English messages (`lib/http/validation.ts`, `lib/http/user-route.ts`); screens use `safeFetch` and `friendlyError` (`lib/errors/`), so a dropped connection, a crashed route or a developer-style message never reaches the customer. Error and not-found pages live in `app/error.tsx`, `app/(app)/error.tsx`, `app/global-error.tsx` and `app/not-found.tsx`.


## Forgot password and two-factor sign-in

- **Forgot password** (`/forgot-password`, linked from both sign-in pages): enter your email, get a 6-digit code, choose a new password. The answer is identical whether or not the email has an account. A code is tied to the account's current password, so it works once and dies the moment the password changes. Five wrong codes in 15 minutes locks that account's reset for a while. Needs `RESEND_API_KEY` and `EMAIL_FROM` in production, same as verification. Resetting by email does **not** switch off two-factor, and it does not sign out sessions that are already open (they are 7-day JWTs).
- **Two-factor sign-in** (authenticator app, standard TOTP): turn it on from `/profile` (needs your password, then a code from the app). You get 8 single-use recovery codes, shown once. It is stored in the existing `users.two_factor_secret` column as one encrypted value, so there is no migration. Sign-in asks for the code only after the password was right; five wrong codes in 15 minutes locks sign-in for that account for a while; a code can't be used twice.
- **Making staff use it:** set `REQUIRE_ADMIN_2FA=true`. Staff without it then see only a "set it up" screen and the admin API refuses them. Left `false`, staff just see a reminder banner.
- **Lost phone and recovery codes:** another admin with the team permission can use **Reset two-factor** on the person's Team page (never on yourself, never on someone with more access than you). If it is the only Super Admin, run `npm run db:reset-2fa -- their@email.com`.
- Set `APP_NAME` so authenticator apps show your name instead of the site's hostname.


## Transaction search, export and QR setup

- **Transactions** (`/admin/transactions`): search by reference, provider reference, transaction ID, customer name, email or phone, business name or service. Filter by status, type and a Lagos-time date range. The list pages with "Load more", and shows how many transactions match.
- **Export CSV**: downloads whatever the list is currently filtered to. Up to 20,000 rows per file; a bigger range asks you to narrow the dates. Amounts are in naira, times are Lagos time, and text that could run as a spreadsheet formula (a name starting with `=`, `+`, `-` or `@`) is neutralised with a leading apostrophe. Every export is written to the audit log (`TRANSACTIONS_EXPORTED`) and is limited to 10 per 10 minutes per admin. It needs the same permission as viewing transactions.
- **QR code for two-factor setup** is drawn on the server with the `qrcode` package (run `npm install` to pick it up) and shown as an image, so the secret never goes to an outside QR service. The typed key and the tap-to-add link remain as fallbacks.
- `GET /api/admin/transactions` now takes `q`, `status`, `type`, `from`, `to`, `offset` and `limit` and returns `{ data, hasMore }`, replacing the old `cursor`/`nextCursor` paging. Nothing in the app used the old form.


## Setting up Termii (SMS codes)

1. Create a Termii account and fund the wallet.
2. Copy your **API key** and your account's **Base URL** from the Termii dashboard.
3. Request a **Sender ID** (3 to 11 letters or digits, e.g. your app name) and wait for approval. Until it is approved, messages are refused.
4. Ask Termii support to **activate the DND route**. OTPs must use it: Termii says the generic route is promotional only, skips numbers on Do-Not-Disturb, does not deliver to MTN numbers between 8pm and 8am, and can get a sender ID blocked if used for OTPs.
5. Set `SMS_PROVIDER_API_KEY`, `SMS_SENDER_ID`, `SMS_BASE_URL` (the dashboard's Base URL) and `SMS_CHANNEL=dnd`, then redeploy.
6. Request a phone verification code for your own number from `/profile` and confirm it arrives.
