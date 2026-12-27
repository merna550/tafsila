## Plan (#503)

**Approach.** Change the single constant `DEFAULT_AFTER_SIGN_IN` to `/home`, replace the hardcoded `/dashboard` strings, delete the placeholder page, redirect old links, and re-home the three things that page hosted (phone-not-verified banner, `WelcomeTracker`, sign-out). Sign-out is already on `/settings` (`SettingsScreen`), so it needs no new home. No schema, API, migration or env change.

### Files to change (code)

- `apps/web/src/shared/auth/safe-next.ts` - `DEFAULT_AFTER_SIGN_IN = "/home"` (+ JSDoc example). Covers `resolveNextPath`, `WELCOME_PATH`, `callbackDestination`, `access-guard` signed-in redirect, `verify/page.tsx` default.
- `apps/web/src/shared/auth/access-guard.ts` - add `"/home"` to `PROTECTED_PREFIXES` (today `/home` is only guarded by the layout; the proxy guard must cover the new landing), drop `"/dashboard"`, fix JSDoc examples. Note: dropping it means `/dashboard` is no longer guarded, so the redirect below must run for signed-out users too (it ends at `/home`, which then sends them to sign-in with `next=/home`).
- `apps/web/src/shared/auth/require-session.ts` (line 21) and `apps/web/src/app/[locale]/(projector)/layout.tsx` (line 18) - `next=%2Fdashboard` -> use `DEFAULT_AFTER_SIGN_IN` encoded (no literal).
- `apps/web/src/features/auth/components/WelcomeTracker.tsx` (line 29) and `hooks/use-reset-password.ts` (line 25) - `router.replace(DEFAULT_AFTER_SIGN_IN)`; `features/auth/model/next-path.ts` JSDoc.
- `apps/web/src/features/verify-phone/PhoneNotVerifiedBanner.tsx` - `VERIFY_HREF` built from `DEFAULT_AFTER_SIGN_IN`; comments in it, `verify-phone/index.ts`, `auth-redirects.ts` ("dashboard" wording).
- `apps/web/src/features/workshop-home/WorkshopHomeScreen.tsx` - render `<PhoneNotVerifiedBanner />` and `<Suspense><WelcomeTracker /></Suspense>` (they only lived on the old page). Cross-feature import goes through the public `features/auth` / `features/verify-phone` index files, as the old page did.
- **Delete** `apps/web/src/app/[locale]/(dashboard)/dashboard/page.tsx` (the `(dashboard)` layout stays: `designs` and `settings` still use it).
- **Redirect** `/dashboard` -> `/home` (and `/en/dashboard` -> `/en/home`): add a `redirects()` entry in `apps/web/next.config.ts` (permanent: false, covers `/dashboard` and `/dashboard/:path*`; locale-aware via the two prefixes). Fallback if next-intl routing intercepts it first: a tiny `(public)/dashboard/page.tsx` calling the i18n `redirect("/home")` - build verifies with the e2e test below, and only one of the two is kept.
- `apps/web/messages/en.json` and `ar.json` - delete the `dashboard` block (lines 39-42); check `nav` etc. unaffected (no other key uses it: grep shows only the deleted page and e2e).

### Tests (unit, update)

- `shared/auth/safe-next.test.ts`, `auth-redirects.test.ts` (4 expectations incl. `/en/dashboard` examples -> pick a non-default path like `/settings` for the "keeps a safe next" cases, and `/home` for defaults), `route-handlers.test.ts` (lines 81, 90), `access-guard.test.ts` (signed-out `/home` and `/en/home/...` -> sign-in with `next`; signed-in on `/sign-in` -> `/home` and `/en/home`; `/homes` and `/entry/home` stay allowed), `features/auth/model/next-path.test.ts`, `shared/layout/AppNav.test.tsx` (pathname `/dashboard` -> `/home`), `verify-phone/components/verify-phone-screens.test.tsx` (backHref).
- New small unit test: `PhoneNotVerifiedBanner` href is `/verify?next=%2Fhome`.

### Tests (e2e, update ~33 steps)

`auth.spec.ts` (9: URL `/home$`, drop the `t.dashboard.title` heading checks -> assert the home screen testid; sign-out step goes `page.goto(prefix + "/settings")` then the sign-out button; guard check `/home` -> `/sign-in?next=%2Fhome$`), `verify-phone.spec.ts` (12, incl. `next=%2Fhome`, `/en/home$`, helper that "opens the dashboard"), `guard.spec.ts` (3), `m1-exit.spec.ts` (3, sign-out via `/settings`), `admin.spec.ts` (2), `clients.spec.ts` (2), `clients-import.spec.ts` (2), `measurements.spec.ts` (1), `settings.spec.ts` (1), `workshop-home.spec.ts` (no change expected; its "back" link flow now lands on `/home`). New e2e case in `guard.spec.ts`: signed-out and signed-in `/dashboard` (ar and `/en`) end on `/home` / `/en/home` (or sign-in with `next=/home`).

### Docs

- `docs/decisions/503-land-on-home.md` (new): start page is `/home`; supersedes the "Start page stays /dashboard" deviation in `docs/plans/448-workshop-home.md` (line 96) and the ADR-448 point 2; `/dashboard` kept only as a redirect.
- Edit: `docs/decisions/448-workshop-home.md` (point 2), `docs/decisions/30a-clients-screens.md` (line 12, fixed `next` fallback), `docs/frontend/README.md` (line 58 `AppNav` rendered by `(dashboard)/layout`; line 60 "dashboard banner"), `docs/backend/tutorials/google-oauth.md` (line 11), SRS FR-AUTH rows only if they name the landing page (grep found none; no SRS change expected).
- Test cases: `docs/test-cases/auth/25-auth.md` (TC-AUTH-25-02, -07, -08), `25b-session-and-api-auth.md` (TC-AUTH-91-01, -03), `26-phone-otp.md` (TC-AUTH-26-19 "dashboard notice"), `ui/34-m1-exit-check.md`, `ui/workshop-home.md` (add TC-UI-503-01 landing + TC-UI-503-02 old link).
- Leave historical `docs/plans/*` files and `docs/design/screens/Admin*Dashboard*` (admin dashboard design, unrelated) untouched. `packages/*` and `supabase/` hits are unrelated (admin analytics, Paymob).

### Reuse

Everything is existing code: `DEFAULT_AFTER_SIGN_IN` (shared/auth), `PhoneNotVerifiedBanner`, `WelcomeTracker`, `SignOut` (already in Settings), `WorkshopHomeScreen`. Nothing new is created except the decision file and (maybe) a one-line redirect entry; a new `/dashboard` page is only the documented fallback.

### Manual test cases (draft)

TC-AUTH-503-01 sign-in (email, Google) lands on `/home`; -02 sign-up -> verify skip -> `/home` with welcome toast and phone notice; -03 reset password -> `/home`; -04 old `/dashboard` and `/en/dashboard` bookmark -> `/home`; -05 signed-out `/home` -> sign-in -> back to `/home`; -06 unsafe `next` (`//evil.com`) still ignored.

### Risks

- Dropping `/dashboard` from the proxy guard before the redirect works: covered by the new guard e2e.
- Banner/tracker inside the workshop shell may look different (indigo theme): visual check on the home screen at ar/en and mobile; `WelcomeTracker` needs `<Suspense>` (uses `useSearchParams`).
- Sign-out no longer on the landing page: reachable at `/settings`; flagged, not changed (the workshop shell has no sign-out; a shell menu is a separate issue).

**Size:** S (about 25 files, mostly string swaps) - label ok. build:sonnet ok. `needs-interactive.mjs` on the code files: `no`.

## Deviations

None.
