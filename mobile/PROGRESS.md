# SC Data Mobile: progress

## Phases

| Phase | Status | Where |
|---|---|---|
| 1. Audit and API map | Done | Earlier audit document |
| 2. Project setup and design system | Done | `package.json`, `app.config.ts`, `src/theme/` |
| 3. Authentication and secure API | Done, runs in Expo Go | `src/api/client.ts`, `src/store/auth.store.ts`, `app/(auth)/` |
| 4. Dashboard and wallet | Done, runs in Expo Go | `app/(tabs)/index.tsx`, `app/wallet/` |
| 5. Airtime and data | Done, runs in Expo Go | `app/airtime/`, `app/data/` |
| 6. Electricity and cable TV | Done | `app/electricity/`, `app/cable-tv/` |
| 7. Transactions, receipts, notifications | Done | `app/(tabs)/transactions.tsx`, `app/transactions/`, `app/notifications/` |
| 8. Profile, security, PIN | Done | `app/(tabs)/profile.tsx`, `app/profile/` |
| 9. Referrals, SC, giveaway | Done | `app/referrals/`, `app/giveaway/` |
| 10. Brand and sign-in redesign | Done | `src/components/ScLogo.tsx`, `CapsuleTabBar`, `app/(auth)/login.tsx` |
| 11. Testing | Unit tests written, not run | `__tests__/` |
| 12. Release (EAS, identifiers, icons) | Not started | `eas.json`, `app.config.ts` |

## Reported working on a device (by the user)

- Sign-in, the notch and safe-area layout, and the brand colours.
- The transaction PIN prompt on purchases.
- The redesigned sign-in screen.

## Not yet checked

- `npx tsc --noEmit`.
- The unit tests. `jest` and `jest-expo` are not installed.
- Referrals, SC payment and the giveaway flow on a device.
- Any EAS build, and any call against the live backend from a release build.

## Next steps, in order

1. `npx expo install react-native-svg`, then commit `package.json` and the lock file.
2. Run `npx tsc --noEmit` and fix what it reports.
3. Test referrals, SC payment and a giveaway on a device, using the checklist in `README.md`.
4. Set the real bundle ID and package, the display name, and the icons. Then run `eas init`.
5. Decide on the unit tests: add `jest` and `jest-expo` with a `test` script, or remove them.
6. Backend gaps: the electricity token, push tokens, server-side logout.
