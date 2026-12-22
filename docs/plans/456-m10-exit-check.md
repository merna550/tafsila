## Plan #456: M10 exit check (manual case, seeded workshop week, one e2e journey)

### Decision (already recorded)

The plan question is closed by ADR-456 (`docs/decisions/456-workshop-features-free-for-now.md`): every workshop feature stays free until the beta; no plan field, no gating. Nothing to build for it. The exit case below has **no team step** (#442/#451/#455 are post-launch, ADR-442). No `needs:decision` is left.

### Approach

1. A dedicated seeded account, so the demo week never moves the hand-computed numbers of `pro@` (payments, reports and stock tests assert them).
2. One manual case file for Merna with entry paths and seeded data.
3. One Playwright journey on the real local Supabase + API (the setup `incoming-requests.spec.ts`, `payments.spec.ts` and `reports.spec.ts` already use), not mocks.

### Files to create / change

- **create** `docs/test-cases/ui/m10-exit.md`: cases `TC-M10-456-01..12`, steps in the order of the exit criteria:
  1. Request from the link `/w/week-workshop` (public, no sign-in). Note: `REQUEST_LINK_PUBLIC_ENABLED` is off in production (ADR-441) and on in dev, test and staging, so this case runs on staging only.
  2. Accept it: sign in `week@tafsila.test` → Orders → "Review" banner → Accept and price (price, deposit received, due date).
  3. Approval: order → Approval → create link → open `/a/<token>` signed out → note, approve → order shows the approved stage.
  4. Deposit with a method: order → Record a payment → InstaPay → receipt on WhatsApp dialog (link only, nothing is sent).
  5. Fitting correction → new version: seeded order "Week abaya" (linked pattern) → Fitting → waist -2 cm → Apply → version 2 → open in the editor.
  6. Delivery: change stage to delivered.
  7. Final payment: Payments → Record → All remaining → order shows balance 0.
  8. Client statement: Reports → client statement for the week client → Print (number `2026/00N` is issued) and Send on WhatsApp (link only).
  9. Numbers: Home cards and Payments cards equal the hand-computed table at the end of the file.
  10. Out of scope line: team steps (post-launch), live Paymob, WhatsApp delivery.
      Also: expected numbers table, "Known follow-ups" table, manual run log (staging, empty).
- **change** `supabase/seed.sql`: a new account **`week@tafsila.test`** (`Test1234!`, Pro, verified phone, same insert pattern as the other accounts) with workshop profile slug `week-workshop` (link on), 2 clients with measurement sets, one design with one version owned by it, order "Week abaya" (#, linked to that design/version/set, stage `fitting`, price 3000, deposit 1000 InstaPay, so 2000 owed) and one more order delivered earlier in the month (fully paid) so the month cards have a non-zero base. No pending request is seeded (the journey creates it). Use the next free ids in the `…0000000000xx` range.
- **change** `docs/backend/seed-data.md`: account row + a "Workshop week (#456)" row with the expected numbers (collected, owed, late, open orders, statement number), as the other #4xx rows do.
- **create** `apps/web/e2e/m10-exit.spec.ts`: one test, `ar-desktop` only (`test.skip` on other projects, `retries: 0` configured on the describe): the same journey as steps 1-9, with unique client names (`randomInt`) like `incoming-requests.spec.ts`. Home and Payments are asserted **as a delta** against the values read before the journey (the four viewport projects share one database), the statement number as "the next one after the one read from the previous-reports list". `window.print` and `window.open` are recorded (copy the 12-line helper from `reports.spec.ts` into `support/` and use it from both, no duplicate). Sign-in through `support/admin.ts` `signInAsAdmin`. Fitting uses the seeded linked order, the rest uses the order from the request.
- **change** `apps/web/e2e/reports.spec.ts` only to import the moved print/open recorder.

### Data / API

No migration, no API change, no OpenAPI/Postman change (seed + tests only). New rows go through `supabase/seed.sql`; `private.workshop_can` and the payment trigger keep `paid_piastres` (never set it in the seed, ADR-430 note).

### Reuse

- Public request, accept, approval, fitting, payments, reports and home: all existing screens/endpoints, nothing new in `apps/web/src` or `packages/*`.
- E2E helpers: `support/app.ts` (`projectLocale`), `support/admin.ts` (`signInAsAdmin`), `sendRequest` pattern from `incoming-requests.spec.ts` (it is local to that file; export it to `support/requests.ts` and reuse rather than copy), `support/pattern.ts` is not needed because the pattern is seeded.
- New account instead of extending `pro@`: checked; extending `pro@` would change numbers asserted by #430/#438/#447/#449 tests.
- Per-feature mocked specs (`client-approval.spec.ts`, `fitting.spec.ts`) do not cover the chain, which is why the journey runs against the real API.

### Test plan

- **E2E** (the deliverable): `m10-exit.spec.ts` as above. Inputs: price 3200, deposit 800 InstaPay, final payment "all remaining"; expected: order balance 0, Payments collected +3200 and owed unchanged by this order, Home collected card +3200, statement issued with the next number, print called once, `wa.me` opened once.
- **API integration:** `pnpm api:test` and the pgTAP suite must still pass with the extra user (risk below). If a test counts users or clients of the whole seed, update its expected number in the same PR.
- **Manual** (IDs): TC-M10-456-01 request from link · 02 accept and price · 03 client approves · 04 deposit by InstaPay · 05 fitting makes version 2 · 06 delivery · 07 final payment · 08 statement printed · 09 statement sent · 10 home numbers · 11 payments numbers · 12 Arabic RTL and phone width on the whole flow.

### Docs to update

`docs/test-cases/ui/m10-exit.md`, `docs/backend/seed-data.md`, `docs/milestones/M10-workshop-management.md` (exit line: team step dropped, link to the case), `docs/SRS.md` only if a FR-WS row has no case yet (check FR-WS-01..25, 28..30 against the case table).

### Known follow-ups (listed in the case file; not part of this issue)

| Follow-up                                               | Where            | Effect on the case                                                         |
| ------------------------------------------------------- | ---------------- | -------------------------------------------------------------------------- |
| A4 visual snapshot of the printed report                | #454             | print is checked by eye and by the e2e call count only                     |
| Measurement set created from the request's measurements | #450             | after accept, the order has no set; the fitting step uses the seeded order |
| Login landing `/home` vs `/dashboard`                   | #448             | the case opens `/home` by URL after sign-in                                |
| Money gating on `/order-payments*`                      | team (#442/#455) | not testable until a non-owner role exists                                 |
| `pricePiastres` naming/handling                         | ADR-442          | seed and e2e use the current field names                                   |

### Risks

- **Shared DB across viewport projects:** journey is single-project and delta-based; unique names.
- **New seed user can break counts** (admin list, hand-computed totals): run `pnpm api:test`, pgTAP and the e2e specs for admin/payments/reports before the PR.
- **Request link off in production:** the case says staging only; the e2e relies on the dev/test default.
- **The journey needs a real DB:** it runs only in the CI e2e job that already starts Supabase; a local run needs `supabase start`.
- Merna must run the case on staging after the PR (acceptance criterion 2); that is not automatable.

### Size and labels

Current labels `size:S` / `build:haiku` look too small (seed, two docs, one cross-feature e2e, shared helper move). Suggest **size:M, build:sonnet**; I did not change labels as instructed. `plan:none` stays. `needs-interactive.mjs`: **no**. Status `status:plan-review` is already set.

## Deviations

- The week account's phone is `+201000000040`, not a new number in the `…05` range: `+201000000005` is already reserved for e2e in `docs/backend/seed-data.md`.
- The accept step has no deposit in the journey: the accept dialog has no payment method, so the deposit is recorded afterwards from the order with InstaPay (TC-M10-456-04). Price 3200, deposit 800 InstaPay, final payment "all remaining" are unchanged.
- `sendRequest` moved to `support/requests.ts` with an added `slug` argument (and `recordPrintAndOpen` to `support/print-open.ts`), as planned.
- Statement: the e2e prints one report (number next after the last) and sends the second one on WhatsApp (next number after that), like `reports.spec.ts`.
- The journey could not be run locally (no Docker in the build session); it runs in the CI e2e job.
