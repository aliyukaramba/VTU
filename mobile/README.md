# VTU Mobile (Expo / React Native)

Native Android and iOS client for the existing VTU web backend. One TypeScript codebase.
It calls the same backend and database as the website. It does not contain business logic
that the server doesn't also enforce.

## Status

**Source complete, not yet built or run.** The source was written in an environment without
npm registry access, so none of the following have been executed: dependency install,
TypeScript check, lint, tests, `expo start`, Android or iOS builds, EAS builds. Run the steps
in "First run" below and treat the results as the real status.

## Backend dependency (required)

This app needs the backend patch `vtu-mobile-backend.patch` applied to the VTU web repo first.
It adds:

- bearer-token authentication on every consumer route (`requireSession()`),
- `POST /api/mobile/auth/login`, `POST /api/mobile/auth/refresh`,
- `GET /api/mobile/me`, `GET /api/mobile/transactions`, `GET /api/mobile/transactions/[id]`.

Without it, sign-in and every screen fail.

## Proposed identifiers (CONFIRM BEFORE STORE SUBMISSION)

These are placeholders in `app.config.ts`. They were not taken from the repository.

| Item | Proposed value | Where |
|---|---|---|
| Display name | `VTU` | `app.config.ts` `APP_NAME` |
| Slug | `vtu-mobile` | `APP_SLUG` |
| URL scheme | `vtu` | `SCHEME` |
| iOS bundle ID | `com.example.vtu.mobile` | `IOS_BUNDLE_ID` |
| Android package | `com.example.vtu.mobile` | `ANDROID_PACKAGE` |

`com.example.*` is a placeholder and must be replaced. Apple and Google reject it.

## Brand

Colours come from the web app's `LOGO-AND-BRAND-GUIDE.md`: navy `#123F78`, cyan `#16BAC6`,
light grey `#E1E4E7`, muted grey `#68747E`, white cards. The web repo's logo is a placeholder,
so no real logo is bundled.

## Required assets (not included — build fails without them)

`app.config.ts` references these files. Add them under `assets/` before any build:

- `assets/icon.png` — 1024×1024, no transparency for iOS
- `assets/adaptive-icon.png` — 1024×1024 Android foreground, transparent background
- `assets/splash.png` — 1284×2778 recommended

## Configuration (environment variables)

Set these in `.env` for development and in EAS secrets for builds. Never commit real values.

| Variable | Purpose |
|---|---|
| `EXPO_PUBLIC_API_BASE_URL` | Base URL of the VTU backend, no trailing slash. Required. |
| `EXPO_PUBLIC_APP_ENV` | `development`, `preview` or `production`. |
| `EAS_PROJECT_ID` | Set after `eas init`. Build-time only. |

Nothing secret is embedded in the app. The only credential on the device is the user's own
bearer token, which is stored in the device keychain via `expo-secure-store`.

## First run

```bash
cd vtu-mobile
npm install
# Align Expo SDK 52 packages to the versions Expo expects (recommended):
npx expo install --check
cp .env.example .env          # then set EXPO_PUBLIC_API_BASE_URL
npm run typecheck
npm run lint
npm test
npx expo start
```

Expo Router's typed routes are generated on first `expo start`. Until then, `typecheck` may
report route-literal errors. Run `npx expo start` once, then re-run `typecheck`.

## Build

```bash
npx eas-cli init                              # once, sets EAS_PROJECT_ID
eas build --profile development --platform ios   # simulator build
eas build --profile preview --platform android   # APK for testing
eas build --profile production --platform android # AAB for Play Store
eas build --profile production --platform ios     # App Store
```

## Feature matrix against the brief

| Area | Status | Notes |
|---|---|---|
| Sign in (email, password, 2FA code) | Built | Uses `/api/mobile/auth/login`. |
| Sign up | Built | Backend creates the account; user signs in afterwards. |
| Forgot / reset password | Built | Generic messages, no account enumeration. |
| Session persistence | Built | Token in SecureStore only. Refresh on 401 with single-flight. |
| Sign out | Built (device only) | Server tokens are stateless. Server-side revocation is not built. |
| Protected routes | Built | `AuthGate` in `app/_layout.tsx`. Query cache cleared on sign-out. |
| Dashboard | Built | Balance from server; recent activity; quick services; pull-to-refresh. |
| Total transaction count | **Not built** | No backend endpoint. |
| Announcements / promotions | **Not built** | No backend endpoint. Nothing is faked. |
| Airtime | Built | Network list mirrors the server enum. Balance check is a hint; server decides. |
| Data | Built | Plans and prices from `/api/data/plans`. Never hardcoded. |
| Electricity | Built | Meter must be verified before pay. Minimum enforced as hint. |
| Electricity token display | **Not built** | The purchase response does not include a token. Backend change needed. |
| Cable TV | Built | Smartcard verified before pay; packages from `/api/cable/packages`. |
| Wallet balance and funding | Built | Opens gateway page; polls server for the outcome. |
| Wallet withdrawals | **Not built** | No bank list endpoint. |
| Wallet funding history | Built | Filtered transaction list. |
| Transaction history | Built | Cursor pagination, search, type filters. |
| Receipt view and share | Built | Metadata is never shown (may hold provider payloads). |
| Notifications list and read-all | Built | Unread count on the bell. |
| Push notifications | **Not built** | No endpoint to register Expo push tokens. |
| Profile view and edit | Built | Uses `/api/mobile/me` and `PATCH /api/profile`. |
| Change password | Built | Server revokes nothing; existing tokens remain valid until expiry. |
| Transaction PIN set / change | Built | |
| Email verification | Built | Send code and confirm. |
| Two-factor setup | **Not built** | Setup flows are web-only. The app shows the status and points to the website. |
| Referrals and SC | Built | Refer & earn screen, optional referral code at sign-up, and paying part of airtime or data with SC. |
| Support tickets | **Not built** | Out of the brief's core list; endpoints exist. |
| Biometric unlock | **Not built** | |
| Maintenance mode | **Not built** | The app shows generic errors instead. |
| Tablet-specific layouts | **Not built** | Layouts scale to width, but there is no tablet design. Phone-first. |
| Light and dark theme | Built | Follows the system setting. |
| Purchase double-submit protection | Built | Ref lock plus disabled button. Purchases are never retried automatically. |
| Success shown only on server SUCCESS | Built | `utils/purchase.ts`, unit-tested. |

## Known gaps requiring backend changes

1. Electricity token: return it from `/api/electricity/purchase` (or a `/api/mobile/transactions/[id]` field), and display it on the receipt.
2. Consumer transaction count and announcements: add endpoints if the dashboard should show them.
3. Push tokens: add a table and `POST /api/mobile/push-token`. Then add `expo-notifications`.
4. Server-side logout: add a `tokenVersion` on users and check it in `verifyMobileToken`.
5. Bank list and withdrawal endpoints for the app, if withdrawals are wanted on mobile.

## Security notes

- Tokens only in SecureStore (`AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY`). Never AsyncStorage.
- Purchases are confirmed by the server. The app never marks money as credited or sent on its own.
- A network drop during a purchase sends the user to history. The app does not retry the purchase.
- Receipts never show `metadata`, which can hold raw provider payloads.
- Error messages shown to users come from the server's customer-safe text, or from fixed client strings.
- Suspended accounts lose API access at once. The check runs on the server for every bearer request.

## Tests

`__tests__/` covers money formatting, phone hints, purchase outcome rules, validation rules
(amount bounds, password policy, PIN, meter and smartcard formats), and error normalisation.
These have not been run. They are pure logic and should pass on first run, but confirm.

Not covered by automated tests (test manually on a device or simulator):
sign-in with 2FA, token refresh after expiry, the funding browser round-trip, each purchase
flow end to end, offline behaviour, and the Android back button.

## Manual test checklist

- [ ] Sign up, then sign in with the same account used on the website
- [ ] Sign in with 2FA on, with a wrong code, and with a correct code
- [ ] Force-close and reopen: still signed in
- [ ] Wrong password: clear message; no account enumeration
- [ ] Forgot password → reset → sign in
- [ ] Dashboard balance matches the website wallet
- [ ] Airtime: insufficient balance shows the server message and does not charge
- [ ] Airtime: a successful purchase shows Successful, and history updates
- [ ] Data: plan list loads per network; a FAILED response shows Failed, not success
- [ ] Electricity: check meter; changing a meter digit requires a new check
- [ ] Cable: check smartcard; package list loads per provider
- [ ] Double-tap Pay: only one purchase is created
- [ ] Turn off Wi-Fi mid-purchase: shows the "check your history" message
- [ ] Fund wallet: browser opens; balance updates after payment
- [ ] Notifications: unread count and mark-all-read
- [ ] Sign out: returns to sign-in; back button does not reopen protected screens
- [ ] Dark mode: all screens readable
- [ ] Small Android phone and a large iPhone: no clipped text or buttons
