# VTU Mobile — Progress

## Phases

| Phase | Status | Evidence |
|---|---|---|
| 1. Audit and API map | Done | `MOBILE_API_AUDIT.md` (delivered earlier) |
| 2. Project setup and design system | Source written, **not run** | `package.json`, `app.config.ts`, `src/theme/` |
| 3. Authentication and secure API | Source written, **not run** | `src/api/client.ts`, `src/store/auth.store.ts`, `app/(auth)/` |
| 4. Dashboard and wallet | Source written, **not run** | `app/(tabs)/index.tsx`, `app/wallet/index.tsx` |
| 5. Airtime and data | Source written, **not run** | `app/airtime/`, `app/data/` |
| 6. Electricity and cable TV | Source written, **not run** | `app/electricity/`, `app/cable-tv/` |
| 7. Transactions, receipts, notifications | Source written, **not run** | `app/(tabs)/transactions.tsx`, `app/transactions/[id].tsx`, `app/notifications/` |
| 8. Profile, security, settings | Source written, **not run** | `app/(tabs)/profile.tsx`, `app/profile/` |
| 9. Testing and fixes | Unit tests written, **not run** | `__tests__/` |
| 10. EAS and release | Config written, **assets and identifiers missing** | `eas.json`, `app.config.ts` |

## Verification done in the authoring environment

- All 71 TypeScript and TSX files parse without syntax errors.
- Every `@/` import resolves to an existing file.
- Key exported symbols used across modules are present.

## Not verified

- Type checking against installed packages (no `node_modules`).
- Lint, unit tests, `expo start`, Android and iOS builds, EAS.
- Any call against a running backend.

## Outstanding (in priority order)

1. Apply `vtu-mobile-backend.patch` to the web repo; run its tests.
2. Confirm identifiers (name, bundle ID, package) and add the three image assets.
3. `npm install`, `npx expo install --check`, `npm run typecheck`, `npm run lint`, `npm test`.
4. `expo start` on a device; work through the manual checklist in README.md.
5. Backend gaps listed in README.md (electricity token first).
