# VTpass integration (airtime, electricity, cable)

Data stays on SmartTeck. Airtime, electricity and cable now go through VTpass (`lib/providers/vtpass/`).

## Setup (do these in order)
1. Create a sandbox account at https://sandbox.vtpass.com, open **Profile → API Keys**, set *API AUTHENTICATION TYPE*
   to `all` or `API keys`, then copy the API key, public key (`PK_…`) and secret key (`SK_…`). The public and secret
   keys are shown **once**.
2. Add to your environment (Vercel / `.env.local`):
   `VTPASS_ENVIRONMENT=sandbox`, `VTPASS_API_KEY`, `VTPASS_PUBLIC_KEY`, `VTPASS_SECRET_KEY`.
3. Run `npm run db:seed` so the `VTPASS` provider row exists (no schema migration needed — the enum already had it).
4. Admin → Pricing → **Sync plans** to pull DSTV / GOTV / Startimes bouquets. They arrive UNPRICED; set a selling price
   on each bouquet you want to sell (unpriced bouquets are hidden from customers).
5. Fund a test wallet and try the flows below.

## Sandbox test values (from VTpass docs)
| Flow | Success | Notes |
|---|---|---|
| Airtime | phone `08011111111` | any other number simulates a failure |
| Electricity (prepaid / postpaid) | meter `1111111111111` / `1010101010101` (Ikeja) | verify only passes for these |
| Cable (DSTV) | smartcard `1212121212` | verify only passes for this |

Pending / timeout / no-response simulations (`201000000000`, `300000000000`, `400000000000`, `500000000000`) can't pass
our verify gate or NG phone validation in the UI; exercise those against `VtpassProvider` directly or with a mocked client.

## How money safety works
- `request_id` is derived from our `clientReference` (`requestIdFor`), so reconciliation can requery VTpass from the
  reference we already store.
- Only definite "not processed / not charged" codes refund immediately. `099`, `089`, `014`, `083`, timeouts and anything
  unrecognised stay `PENDING_RECONCILIATION` and are requeried (cron `frequent`, now covering airtime/electricity/cable).
- Requery treats auth/limit codes as inconclusive, never as failure.
- Prepaid electricity tokens are saved to `transactions.metadata` and shown on the receipt.

## Before going live
- Confirm the disco service IDs marked unverified in `lib/providers/vtpass/discos.ts`.
- Confirm Startimes / GOTV payloads in the sandbox (built from the DSTV flow + VTpass naming).
- Get your server IP whitelisted by VTpass and whitelist the products you sell (error codes 027 / 028).
- Switch `VTPASS_ENVIRONMENT=live` and use live keys.
