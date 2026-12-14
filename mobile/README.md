# SC Data Mobile (Expo)

The Android and iOS app for the SC Data platform. It uses the same backend and database as the
web app, and it doesn't enforce any business rule the server doesn't also enforce. It is
built with Expo SDK 58 and React Native 0.88, using expo-router.

## Status

- **Runs in Expo Go.** Sign-in and the main flows have been checked on a device.
- **Not yet run by us:** `tsc --noEmit`, the unit tests (see "Tests"), and any EAS build.
  Run these before you ship.
- **Not yet done:** store identifiers (see "Identifiers"), app icons and splash screen.

## Backend

The `/api/mobile/*` routes are on `main`: sign-in, token refresh, `/api/mobile/me`, and the
transaction list and detail routes. Every other mobile call goes through the same routes as
the web app, authenticated with the bearer token.

Mobile purchases ask for the user's transaction PIN when the server requires one (returns
HTTP 428). The app shows the PIN prompt and retries. A wrong PIN keeps the prompt open.

## Configuration

Create `mobile/.env` (Expo loads it automatically; there is no `.env.example` in the repo yet):

| Variable | Purpose |
|---|---|
| `EXPO_PUBLIC_API_BASE_URL` | Base URL of the backend, with no trailing slash. Required. |
| `EXPO_PUBLIC_APP_ENV` | `development`, `preview` or `production`. |
| `EAS_PROJECT_ID` | Set by `eas init`. Used at build time only. |

Nothing secret is embedded in the app. The only credential on the device is the user's own
bearer token, stored with `expo-secure-store`.

## Run it

```bash
cd mobile
npm install
npx expo install react-native-svg   # see "Known gaps"
npx expo start -c
```

Scan the QR code with Expo Go. Run the type check with `npx tsc --noEmit`.

Expo Router's typed routes are generated on the first `expo start`. If `tsc` reports
route-literal errors before that, run `npx expo start` once and try again.

## Brand

Colours come from the web brand: navy `#123F78`, cyan `#16BAC6`, light grey `#E1E4E7`, muted
grey `#68747E`, white cards. The logo is the `ScLogo` SVG component
(`src/components/ScLogo.tsx`), the same mark as the web app. The sign-in screen shows the
wordmark "SC Data". The app follows the system light or dark setting.

## Identifiers

These are placeholders in `app.config.ts`. They are not store-ready.

| Item | Current value | Where |
|---|---|---|
| Display name | `SC Data` | `APP_NAME` |
| Slug | `vtu-mobile` | `APP_SLUG` |
| URL scheme | `vtu` | `SCHEME` |
| iOS bundle ID | `com.example.vtu.mobile` | `IOS_BUNDLE_ID` |
| Android package | `com.example.vtu.mobile` | `ANDROID_PACKAGE` |

`com.example.*` is rejected by Apple and Google. Replace it, and change the display name to
match the brand (the sign-in screen already says "SC Data").

Icons are in `assets/` (`icon.png` 1024×1024, `adaptive-icon.png`, `splash.png`). They are
present but are the template images, not final artwork.

## Build

```bash
npx eas-cli init                                  # once, sets EAS_PROJECT_ID
eas build --profile development --platform ios    # simulator build
eas build --profile preview --platform android    # APK for testing
eas build --profile production --platform android # AAB for Play Store
eas build --profile production --platform ios     # App Store
```

## Features

| Area | Status | Notes |
|---|---|---|
| Sign in (email, password, 2FA code) | Built | `/api/mobile/auth/login`. |
| Sign up with optional referral code | Built | The backend creates the account; the user signs in afterwards. |
| Forgot and reset password | Built | Generic messages, no account enumeration. Email delivery must be configured on the server. |
| Session | Built | Token in SecureStore. Refresh on 401, one request at a time. |
| Sign out | Built (device only) | Tokens are stateless. Server-side revocation is not built. |
| Dashboard | Built | Balance, recent activity, quick services, pull to refresh. |
| Airtime | Built | Can pay part with SC. The server decides the final amount. |
| Data | Built | Plans and prices from the server. Can pay part with SC. |
| Giveaway | Built | Data only. Preview, PIN where required, then a progress screen that runs until the batch finishes. Reopening the app doesn't resume a giveaway. |
| Electricity | Built | Meter checked before payment. |
| Electricity token display | **Not built** | The purchase response doesn't include a token. |
| Cable TV | Built | Smartcard checked before payment. Doesn't accept SC. |
| Wallet balance and funding | Built | Opens the payment page, then checks the server for the result. |
| Wallet withdrawals | **Not built** | No bank list endpoint. |
| Transaction history and receipts | Built | Cursor pagination, search, filters. Receipts never show raw provider data. |
| Notifications | Built | Unread count and mark all as read. |
| Referrals and SC | Built | Refer & earn screen with code, share, balance and stats. |
| Transaction PIN | Built | Set or change in Profile. Asked for mobile purchases. |
| Profile, password, email verification | Built | |
| Two-factor setup | **Not built** | Shows the status and points to the website. |
| Push notifications | **Not built** | No endpoint to register push tokens. |
| Support tickets | **Not built** | |
| Biometric unlock | **Not built** | |
| Maintenance mode | **Not built** | Shows generic errors instead. |
| Tablet layouts | **Not built** | Phone first. Layouts scale to width. |

## Known gaps

1. **`react-native-svg` is not in `package.json`.** `ScLogo` imports it. Run
   `npx expo install react-native-svg` once, and commit the updated `package.json` and lock file.
2. **No `typecheck`, `lint` or `test` script.** Use `npx tsc --noEmit`. The unit tests in
   `__tests__/` need `jest` and `jest-expo`, which aren't installed. Add them with
   `npx expo install jest-expo jest` and a `test` script, or delete the tests.
3. **Giveaways don't resume** after the app is closed, and there is no list of past giveaways.
4. **Electricity token** needs a backend change to return the token.
5. **Push notifications and server-side logout** need backend work (a push-token table, and a
   `tokenVersion` check in `verifyMobileToken`).

## Tests

`__tests__/` covers money formatting, phone handling, purchase outcome rules, validation
(amounts, password policy, PIN, meter and smartcard formats) and error normalisation. These
are pure logic and haven't been run (see Known gaps, item 2).

Test by hand on a device: sign-in with 2FA, token refresh after expiry, the funding browser
round trip, each purchase end to end, the PIN prompt (correct, wrong and missing PIN), SC
payment, a giveaway from start to finish, and the Android back button.

## Manual checklist

- [ ] Sign up with a referral code, then sign in
- [ ] Sign in with 2FA on, with a wrong code, and with a correct code
- [ ] Force-close and reopen: still signed in
- [ ] Wrong password: clear message, no account enumeration
- [ ] Forgot password, reset, sign in
- [ ] Dashboard balance matches the website wallet
- [ ] Airtime and data: insufficient balance shows the server message and charges nothing
- [ ] Airtime and data: a success shows Successful and appears in history
- [ ] Airtime and data: pay part with SC; the summary shows the split
- [ ] Data: a failed purchase shows Failed, never success
- [ ] Purchase with a transaction PIN set: the prompt appears; wrong PIN keeps it open
- [ ] Electricity: check meter; changing a digit requires a new check
- [ ] Cable: check smartcard; package list loads per provider
- [ ] Giveaway: preview, confirm, progress screen reaches a final state
- [ ] Refer & earn: code copies, share opens, stats load
- [ ] Double-tap Pay: only one purchase is created
- [ ] Turn off Wi-Fi mid-purchase: shows the "check your history" message
- [ ] Fund wallet: browser opens; balance updates after payment
- [ ] Sign out: back button does not reopen protected screens
- [ ] Dark mode: all screens readable
- [ ] Small Android phone and a large iPhone: no clipped text, notch clears
