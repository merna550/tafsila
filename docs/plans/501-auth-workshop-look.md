## Plan — #501 Redraw sign-in and sign-up in the workshop look

**Approach.** Replace the hero layout with one shared centered shell, scoped to the workshop theme. The forms, hooks, schema and redirects stay untouched. Only the page composition changes: shell (top bar, footer) around a heading block and a card, with a link to the other screen below the card.

**Design read (SignIn / SignUp / ForgotPassword boards).** Warm background; top bar with logo + name and the language link; centered column max 420px (forgot: 440px); title (Alexandria 30px) and subtitle; white card (radius 20, 28px padding, soft shadow) holding Google button, "or" divider, fields, primary submit; "No account? Create account" below the card; footer terms line. Forgot: logo above a card (title, intro, email, submit, back link) and a tinted "check your email" panel shown after sending. Hex values in the boards are NOT used: tokens only.

### Files

Create

- `apps/web/src/features/auth/components/AuthShell.tsx` (client): top bar (`Logo` + app name, `LocaleSwitch`), centered `<main>`, footer. Mounts `data-brand="workshop"` on its wrapper and sets it on `<body>` while mounted, like the workshop frame. Reuse check: `useBrandOnBody` is a private function in `features/workshop-shell/WorkshopShell.tsx`, so it cannot be imported across features. Plan: move it to `apps/web/src/shared/layout/use-brand-on-body.ts` (export from the layout barrel) and make WorkshopShell import it (extract, no copy); update its test import if needed.
- `apps/web/src/features/auth/components/AuthHeading.tsx`: h1 + subtitle block (small; no existing page-title component fits, `PageHeader` in `packages/ui` is the left-aligned in-app header).
- `apps/web/src/features/auth/components/AuthSwitchLink.tsx`: "No account? Create account" / "Have an account? Sign in" line, built on `Link` from `@/shared/i18n` + `UiLink` from `@tafsila/ui` (replaces AuthTabs).

Change

- `apps/web/src/app/[locale]/(auth)/layout.tsx`: render `AuthShell` around children, so it also covers `verify` (phone verify card then sits in the workshop shell too; check it still looks right, otherwise move the shell into a route group wrapping only the five screens). Decision: move the folder `(with-hero)` to `(screens)` and put the shell in that layout, leaving `verify` as is (verify is outside this issue's scope).
- `(with-hero)/layout.tsx` -> renamed `(screens)/layout.tsx`: shell only. Pages `sign-in`, `sign-up`, `forgot-password`, `reset-password` move with it (URLs unchanged: route groups are not in the URL).
- `AuthCard.tsx`: new look (rounded-xl+ card, border, shadow token, padding); remove the terms line (moves to the shell footer); `max-w` column.
- `sign-in/page.tsx`: heading block, card = `GoogleButton` first (when enabled) then divider then `SignInForm`; `AuthSwitchLink` below. `sign-up/page.tsx` the same. Google currently renders after the form, so `GoogleButton` is split into the button and a divider, or reordered with a prop; the "or" divider shows only when Google is enabled (as today).
- `SignInForm.tsx` / `SignUpForm.tsx` / `ForgotPasswordForm.tsx` / `ResetPasswordForm.tsx`: only class changes if the new gap/spacing needs it; `PasswordField` hint stays. Forgot link already sits under the password field; keep `self-start` (design: start side).
- `CheckEmailNotice.tsx`: tinted panel style (design's "after sending" block) using tokens. Behaviour and copy unchanged.
- `GoogleButton.tsx`: order change as above; button `min-h-12`.
- `features/auth/index.ts`: export new components, drop `AuthHero`/`AuthTabs`.
- `apps/web/messages/ar.json`, `en.json` (`auth`): add `signIn.title`, `signIn.subtitle`, `signIn.noAccount`, `signIn.createAccount`, `signUp.title`, `signUp.subtitle`, `signUp.haveAccount`, `signUp.signInLink`, `forgot.back` if missing; footer terms text split in three parts for the links. Remove `auth.hero.*`, `auth.tabs.*`. Copy follows `docs/design/copy.md` (the boards' Arabic is the reference; check gender-neutral wording rules there).
- Delete `AuthHero.tsx`, `AuthTabs.tsx`, `Mannequin.tsx` (grep shows only the auth feature, its index and e2e use them).

### Reuse

- `Logo`, `Button`, `Input`, `FormField`, `Link as UiLink` from `@tafsila/ui`; `LocaleSwitch`, `Link` from `@/shared/i18n`; the existing form hooks (`use-sign-in`, `use-sign-up`, `use-forgot-password`, `use-reset-password`) and `fields.tsx` unchanged.
- Workshop tokens already exist (`packages/ui/src/tokens.css` `[data-brand="workshop"]`, background `#f5f3ef` token): no new tokens. If a needed token is missing (card border or soft shadow), use existing `border-line` and `shadow-card`; do not add tokens in this issue.
- Create-checks: `AuthShell` - no shared public-page shell exists (`AppShell` in `packages/ui` is the in-app sidebar/header frame, wrong shape); `AuthHeading` / `AuthSwitchLink` - nothing equivalent found in `packages/ui/src/index.ts` or `shared/`.
- Terms and privacy pages do not exist (`app/[locale]/(public)` has only `a/[token]` and `w/[slug]`). Decision: footer shows the sentence with the two phrases styled as text, no dead links, until the legal pages exist; follow-up issue to add them, then link. (Cheap to reverse; logged as `docs/decisions/501-auth-workshop-look.md`.)
- Where users land after sign-in stays as is (out of scope).

### Data / API

None. No schema, migration, OpenAPI or Postman change.

### Test plan

Unit (Vitest, `features/auth/components/auth-screens.test.tsx`; remove the AuthHero and AuthTabs cases)

- `AuthShell`: renders logo name, locale switch, footer sentence, `data-brand="workshop"` on the wrapper (ar and en).
- `AuthSwitchLink`: sign-in variant links to `/sign-up`, sign-up variant to `/sign-in`.
- Sign-in page composition: Google button precedes the email field in DOM order when enabled; no divider and no Google button when disabled.
- `CheckEmailNotice` cases kept (does not reveal whether an account exists).
- `use-brand-on-body`: sets and removes `body[data-brand]`; WorkshopShell test still passes.
  E2E (`e2e/auth.spec.ts`, ar and en projects)
- Rename "tabs, hero and no Google button" test: sign-in shows h1 `auth.signIn.title`, the create-account link, forgot link, no Google button; no `AuthHero` text.
- Replace the "tabs and forgot link" test: click the create-account link -> `/sign-up`; click the sign-in link back; forgot link -> `/forgot-password` heading `auth.forgot.title`.
- Other tests (validation errors, reset without session, invalid link notice, sign-up/sign-in flows) keep working; update only selectors that use `auth.tabs.*` or `auth.hero.*` (lines ~31-32, 53-55 and any helper in `e2e/support`).
- Assert no horizontal scroll at 390px (`scrollWidth <= clientWidth`) on the four screens.
  Visual / manual: screenshots ar and en, desktop and 390px, of sign-in, sign-up, forgot, check-email -> attach to the PR.
  Manual test cases (update `docs/test-cases/auth/25-auth.md`: TC-AUTH-25-10 and TC-AUTH-25-11 wording, hero/tabs removed; add):
- TC-AUTH-501-01 sign-in layout matches board (centered card, Google first, link below)
- TC-AUTH-501-02 sign-up layout and password hint
- TC-AUTH-501-03 forgot and check-email panel
- TC-AUTH-501-04 workshop theme (indigo) on all five screens, also on dialogs; leaves no `data-brand` after navigating to a non-workshop page
- TC-AUTH-501-05 390px: no horizontal scroll, 44px targets
- TC-AUTH-501-06 English LTR mirrors

### Docs

`docs/test-cases/auth/25-auth.md`; `docs/decisions/501-auth-workshop-look.md` (terms text without links; shell scope excludes `verify`); `docs/design/workshop-canvas/README.md` one line marking SignIn/SignUp/ForgotPassword as built; `docs/frontend/README.md` if it names the hero; `docs/plans/445-fit-corrections.md` mentions AuthHero only historically: leave. SRS: no requirement change (FR-AUTH only restyled).

### Risks

- Body-level `data-brand` leaking after navigation from auth to a non-workshop page: handled by the hook cleanup and covered by the unit test.
- Verify screen sharing the group layout: avoided by the `(screens)` group.
- Fonts: Alexandria already loaded for the workshop theme (#407); confirm in the build, do not add a second font loader.
- Google/divider ordering touches `GoogleButton`: covered by unit test, behaviour of `useGoogleSignIn` unchanged.

### Size and labels

size:M is right. build:sonnet is right (mostly composition and tests). `node scripts/needs-interactive.mjs` on the files above: `no`. No `needs:decision` (the one open point, legal links, is decided above). Status label left as is for Merna; this is plan:sonnet/size:M, so per procedure it would be `status:ready`, but I was told not to set status labels.

### Deviations

- Footer terms text is kept as the existing single `auth.terms` string (no three-part split), since there are no links.
- `use-brand-on-body` is tested with a mocked `useEffect` (the web package has no DOM test environment).
- Forgot and reset forms now render the page `h1` (the old hero owned it).
- Sign-in/sign-up subtitles are gender-neutral; the board's Arabic used the feminine.
