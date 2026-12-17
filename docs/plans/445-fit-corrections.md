## Plan — #445 Fit corrections: record at the fitting and apply to the pattern

**Approach.** Corrections are measurement deltas, never geometry (ADR-002): apply builds a new measurement set and saves a new version through the existing save-version path; the engine redraws.

**Files**

- Code-search facts: `save-pattern-version` (`services/save-pattern-version.ts`) throws `PatternInvalidError` (422 `PATTERN_INVALID`) on a failed engine report and writes nothing; measurement sets have **no `source` column** → this PR adds `measurement_sets.source text not null default 'manual'` (`manual|chart|fitting|import`) with migration; `measurementsSchema` has 18 keys in mm.
- `supabase/migrations/<ts>_fit_corrections.sql`: `fit_corrections` (per issue; composite FK to orders; `delta_mm` check ±200; `photo_paths` ≤2 (`order-photos` bucket, folder `<owner>/<order>/fit/`; extend #436 policy)), RLS via `workshop_owner_ids('orders')`; `measurement_sets.source`.
- API: `GET/PUT /api/orders/:id/fit-corrections` (list replace in one transaction), `POST …/apply { updateClient }` → `services/apply-fit-corrections.ts`: read order's measurement set + deltas (keys must be in `MEASUREMENT_FIELDS`), build set `"fitting <date>"` (`source='fitting'`), validate with `validateMeasurements`, call `savePatternVersion` for the order's linked design version with the new measurements (404/422 path: no linked pattern → `FIT_NO_PATTERN` 409, only notes saved; `PATTERN_INVALID` → nothing saved, including the measurement set: wrap in one transaction/ordering: save version first via validation dry-run, then insert set — decide in ADR), `updateClient` re-links client's newest set; compute "what changes in the pattern": compare piece outlines of old vs new version (pure helper in `packages/engine` or `packages/utils` — reuse any existing version-diff utility, check `features/pattern-versions` compare code first). `GET /api/clients/:id/correction-hints`: last 3 orders' corrections, same key and same sign → hint (pure function + tests).
- Web `/orders/[id]/fitting` (workshop group): numbered mannequin marks (reuse the existing mannequin/measurement illustration if the measurements feature has one; else a simple list with numbers — canvas mannequin is "later" for clients, but the board shows one; use list + marks image from `docs/design/…` only if an asset exists), rows − / + 0.5 cm and note, photos (reuse #436 strip components), hint card, affected pieces, buttons "apply → version N" / "save as note only". Entry from the order page (fitting stage).
- Messages ar/en, screenshots `…/445/` vs `renders/FitCorrections.desktop.png`, OpenAPI/Postman/path-list test/tutorial/seed, SRS, ADR-445, TCs, e2e (record, apply, new version listed).

**Reuse.** `savePatternVersion` (free versions, ADR-365 point 1), `validateMeasurements`, measurement-set save service, `getOrder` link fields (#425/#433), `OrderPhotosStrip`/photo hooks (#436), version history hooks (`useVersions`). Created: corrections table/routes/hints/screen.
**Decisions (ADR-445).** Atomicity: validate the new measurements and run the engine report first; only if both pass insert set + version + link in one transaction. Hint threshold 3 orders same direction. Delta unit mm in API, shown in cm.
**Tests.** Unit: apply math (old + delta), hint rule (2 vs 3, opposite sign), no-linked-pattern; integration: refused pattern saves nothing (assert no new set, no version); property: apply then delta 0 is identity. pgTAP RLS. Component + e2e. TC-FIT-445-*.
**Risks.** Largest of the wave; if turns run out split API/UI into two PRs on the same issue (ask). Engine report cost per apply is fine. build:sonnet (plan:opus). needs-interactive: run script.

## Deviations

- **Two PRs.** This PR is the database and API part (`Part of #445`); the screen `/orders/[id]/fitting` follows in a second PR.
- **Fitting photos live on the order, not on each correction.** Two columns `orders.fit_front_path` and `orders.fit_back_path` (strict path check in the database) instead of `photo_paths` on every `fit_corrections` row, which would repeat the same two photos per row. Routes `GET/POST /orders/{id}/fit-photos` and `DELETE …/{slot}`.
- **The #436 storage policy is not extended**: it already reads the first two path parts, so `<owner>/<order>/fit/front.jpg` is covered; order delete already removes the folder recursively.
- **Base of the apply is the linked version's measurements** (the pattern that was actually drawn and fitted), not the order's measurement set; the set is only the new output. This makes "version measurements = old + deltas" exact.
- **No `FIT_*` for the preview**: `GET /orders/{id}/fit-corrections` returns the preview (`nextVersionNo`, `changedPieces`, `status`) by running the engine without saving, so the screen needs no extra route.
- **Extra route** `POST /clients/{id}/correction-hints/{key}/accept` saves the hint's suggested value as the client's newest set (the board's "update permanent size" button).
- **Atomicity** is one `withUser` transaction (set + version + order links + applied marks), after the service has validated the measurements and run the engine; no SQL function.
- **Changed pieces** are computed in `domain/fit-corrections.ts` by redrafting both versions and comparing stitch and cut paths at 0.1 mm; no existing version-diff utility works on stored versions without geometry.
- **Audit fixes:** `FIT_CORRECTIONS_CHANGED` race guard, owner taken from the order row, old fitting photo removed after the new path is recorded, bounded hint query (see ADR-445).

## Screen part (second PR)

- **Mannequin:** no mannequin asset exists in the repo, so the marks card is a numbered list with the same numbers as the rows (README of the screenshots says so).
- **Photo hooks are not the #436 ones:** the fitting photos use `/orders/{id}/fit-photos` with a slot, so `features/fitting` has its own small hooks and reuses `preparePhoto` and `uploadToSignedUrl` from `shared`; no slot needed because the screen and the photos are in the same feature.
- **Entry link:** the orders page takes a `fitting` element prop (built by the route page from `features/fitting`), so orders never import fitting; fitting imports `useOrder` and `orderKeys` from orders.
- **Autosave:** the rows are saved 500 ms after the last change instead of on a save button, so the preview (changed pieces, next version) is always the server's; "save as note only" flushes and returns to the order.
- **Apply tests:** the e2e mocks the API on the dev route (like #444) instead of building a real pattern; the real apply path is covered by the API integration tests of the first PR.
