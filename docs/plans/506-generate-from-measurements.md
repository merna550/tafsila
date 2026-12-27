## Plan for #506 (plan:sonnet, build:sonnet, size M)

Based on `main` at e28b004 (after #508).

### Findings that shape the plan

1. **The pattern page keeps its state in memory.** `usePageStore.load` returns early when the same design is already loaded, so a new URL for a design opened earlier in the session would be ignored. A URL parameter alone is not enough.
2. **A saved pattern brings its own set.** `fromVersion` takes `measurementSetId` from the version even when the URL names another client. Opening client A's pattern for client B therefore shows "no set". This is the main case of this issue, so it must be handled.
3. **A design without a saved version has no stored choices**: the page falls back to `defaultSpec(category)` plus a draft kept only in that browser. Generating from it could draw something else than what she designed.
4. **`clients` cannot import the dialog**: `pattern-options`, `design-picker` and `pattern-page` already import `clients`, and `no-circular` is an error. The dialog enters through the profile's slots, as orders and reports do.

### Approach

1. **Entry point.** On the client's Measurements tab, every set (newest and older) gets "Pattern with these measurements". `ClientProfileSlots` gets an optional `setAction`. Slots are built in a server page, so they cannot be functions: `MeasurementSetCard` renders the slot inside a small context holding that set's id, label and date, and the action reads it. An older set is one big link today; it becomes a link plus a button beside it (no button inside a link).
2. **Dialog** (new feature `generate-pattern`), loaded with `next/dynamic` on first open so the client page does not carry the pattern page code:
   - Title "Pattern with {name}'s measurements"; description = set label and date.
   - **My designs:** title search, single-choice cards, "load more". A design with no saved version is disabled with the visible reason "No saved version".
   - **Ease:** `EasePreference`. **Seam allowance:** `SeamAllowanceFields` in a closed `<details>`. Both start from the chosen design's saved version; a value she has changed stays when she picks another design.
   - **Quick preview:** the real pieces, drafted by the existing engine worker with this set. No drawing before a choice, a skeleton while drafting, the normal error text on failure. A failing validation shows a note but does not block opening: the page has the full report.
   - Footer: cancel, "Generate and open" (disabled until a design is chosen and its details have loaded). No request that writes anything.
   - Empty library: `EmptyState` with `NewPatternLink clientId`. The same link stays, as secondary, under a non-empty list.
3. **URL:** `/designs/{id}/pattern?clientId=&setId=&ease=loose&seam=side:15,neckline:10,armhole:10,hem:30,other:10` (mm). The issue asks for one parameter, the set. Ease and seam travel the same way so that a refresh does not silently drop them. Each is parsed alone; anything invalid or outside 0-50 mm is dropped, and `setId` without `clientId` is dropped.
4. **Pattern page applies it once:**
   - `useLoadDesign` waits for that client's sets when `setId` is present, then the pure `applyRequest` builds the options.
   - `setId` is accepted only if it is in **that client's** list. Otherwise her newest set is used, as today, and a visible notice says the requested measurements were not found. With no sets, the existing "choose measurements" state shows.
   - `usePageStore.load` takes the request with a key. A new key replaces the options even if the design is in memory; an already applied key does nothing, so refetches and "back" keep her edits. The dialog clears the key on submit, so choosing the same values again works.
   - Baseline and base version stay those of the saved version, so the page correctly shows "unsaved".
   - After a successful save, `setId`, `ease` and `seam` are removed with `history.replaceState`. Otherwise a refresh would put the old values back over the saved ones.

### Billing

Nothing is charged, checked or shown. The flow creates **no design**: it opens an existing one, and Save adds a version. That is the case FR-BILL-01 already leaves free ("regenerations of the same design with new measurements"), so a later billing decision does not change this screen.

### Files

**Create** (start with `pnpm gen feature generate-pattern 506`)

- `apps/web/src/features/generate-pattern/`
  - `index.ts`, `GeneratePatternAction.tsx` (button and lazy dialog)
  - `components/GeneratePatternDialog.tsx`, `components/DesignChoice.tsx`, `components/QuickPreview.tsx`
  - `hooks/use-generate-form.ts` (choice, ease, seam, preview input, submit)
  - `model/generate-form.ts` and tests. No existing dialog does this job: checked the designs, orders and pattern-options features.
- `apps/web/src/features/clients/components/measurement-set-context.tsx`: checked the slots; they are fixed elements and cannot know which card they are in.
- `apps/web/src/features/pattern-page/model/page-request.ts` + test: `parsePageRequest`, `patternHref`, `applyRequest`, `requestKey`. Checked `parseEditorQuery`: it is the section editor's query (`section`), and its `editorHref` builds another path.
- `apps/web/src/features/pattern-viewer/components/PatternThumbnail.tsx`: static `<svg>` of a scene with cut and stitch lines. Checked `PatternViewer`: it always brings zoom, measure and keyboard handling. `MarkerDiagram` draws a fabric layout, not a pattern scene. It is built from `ScenePieceView`.
- `apps/web/e2e/generate-pattern.spec.ts`, `docs/decisions/506-generate-from-measurements.md`, `docs/test-cases/ui/506-generate-pattern.md`

**Change**

- `apps/web/src/features/clients/`: `components/MeasurementSetCard.tsx`, `components/MeasurementSetsSection.tsx`, `components/profile/{ClientProfileTabs.tsx,profile-slots.ts}`, `index.ts` (context hook), `components/clients-components.test.tsx`
- `apps/web/src/features/pattern-page/`: `PatternPageScreen.tsx`, `hooks/{use-load-design,use-pattern-page,use-page-store,use-save-action}.ts`, `hooks/use-page-store.test.ts`, `components/PatternLink.tsx` (use `patternHref`), `index.ts`
- `apps/web/src/features/pattern-options/index.ts` (export `EasePreference`, `SeamAllowanceFields`, `isDefaultSeamAllowance`, `withSeamAllowance`), `apps/web/src/features/pattern-viewer/index.ts`
- `apps/web/src/app/[locale]/(workshop)/designs/[id]/pattern/page.tsx`, `(workshop)/clients/[id]/page.tsx`, `dev/workshop/clients/[id]/page.tsx` (screenshots)
- `packages/ui/src/dialog.tsx`: one more width, `"extra-wide"` (`max-w-4xl`, about the board's 920px), with the sticky footer `Sheet` already uses; its story and test
- `apps/web/messages/{ar,en}.json`: `generatePattern.*`, `patternPage.request.setNotFound`

No schema, migration, endpoint, OpenAPI or engine change.

### Reuse

`Dialog`, `OptionCardGroup`, `EmptyState`, `Button`, `Input`, `Skeleton` (`@tafsila/ui`) · `useDesigns`, `NewPatternLink` (`entities/design`) · `OptionIllustration`, `useDesign` (`design-picker`; mount it only once a design is chosen, it has no "off" state) · `useClient`, `useClientMeasurementSets` (`clients`, already cached) · `EasePreference`, `SeamAllowanceFields`, `fromVersion` (`pattern-options`) · `buildPreviewInput` (exported from `pattern-page`) · `usePatternPreview`, `previewErrorToApiError` (`shared/pattern-preview`) · `useDebouncedValue` · `easeProfileSchema`, `edgeKindSchema`, `SEAM_ALLOWANCE_LIMITS_MM` (`@tafsila/schemas`).

### Differences from the board

| Board                    | Here                                                     | Why                                                                                         |
| ------------------------ | -------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Bust and hip ease in cm  | Fitted / regular / loose, with the cm shown as text      | what the engine takes (FR-MEAS-06)                                                          |
| One seam allowance       | Five, by edge, folded away                               | one value would lose the 3 cm hem (ADR-247)                                                 |
| "Link to order" checkbox | Left out                                                 | an order links a **saved** version, and nothing is saved yet; the order form does it (#433) |
| Pieces on every card     | Garment drawing on the cards, real pieces in the preview | one engine run per card otherwise                                                           |
| Trousers, abaya          | Not shown                                                | not drawn by the engine (SRS §1.2)                                                          |

### Test plan

**Unit**

- `parsePageRequest`: full valid URL; bad uuid; `ease=huge`; `seam=hem:51`, `hem:-1`, `foo:10`, `hem:abc`; repeated params; `setId` without `clientId`. Only the bad part is dropped. `patternHref` then parse gives the same request.
- `applyRequest`: client B, sets `[new, old]`, request `old` on a version saved for A -> client B, set `old`, `setFound: true`; id of another client -> `new`, `setFound: false`; empty list -> no set.
- `use-page-store`: same design in memory with a new key -> options replaced, baseline kept; same key again -> edits kept; no request -> today's behaviour.
- `generate-form`: starts from a version with `loose` and hem 40; ease changed by hand survives another choice; submit builds the exact URL.
- Components: action present on newest and older sets and not inside a link; a 0-version card disabled with its reason; empty library shows the link with `clientId`; submit disabled with no choice; `PatternThumbnail` draws one group per piece.

**E2E** (ar and en, desktop and mobile)

- Client with two sets ("Size M" first, then "Size L") and a dress saved for **another** client. Generate from the **older** set with "loose" -> pattern page; options tab shows this client, "Size M", loose; status "unsaved"; save -> next version; refresh -> "saved", same set.
- Open that design's page first, then generate from the client's page without a full reload: the new set is selected (finding 1).
- `setId` of another client, and a random uuid -> notice, her newest set, no crash.
- Empty library -> "new pattern" with her chip. Keyboard only: open, choose with arrows, submit; Escape returns focus to the button. 390px: `scrollWidth <= clientWidth`.
- Regression: `pattern-page`, `clients`, `measurements`, `chat-edit`, `version-compare`, `m1-exit`, `m10-exit`; `scripts/check-engine-chunk.mjs` after the build.

**Visual:** no page baselines in `apps/web`; ar screenshots at 1280 and 390 in the PR, plus one en.

**Manual (draft)**
TC-UI-506-01 from the newest set · -02 from an older set · -03 pattern saved for another client · -04 ease and seam arrive on the page · -05 preview matches the page · -06 design with no saved version disabled · -07 empty library · -08 wrong or foreign set in the URL · -09 save then refresh · -10 same design already open · -11 keyboard and focus · -12 phone 390px, ar and en

### Docs

Decision and test-case files above; `docs/frontend/README.md` (pattern page data flow, new feature); `docs/CONTEXT_MAP.md` row; M10 brief board row for `GeneratePattern`; SRS FR-WS-03 and FR-MEAS-06 status notes.

### Decisions (cheap to reverse, no `needs:decision`)

1. The result is a new version of the **same** pattern, not a copy. Consequence: after saving, the library shows this client on the pattern, and older versions stay in its history. Orders keep pointing to their own version.
2. Ease and seam allowance are in the URL too, removed after the first save.
3. Only patterns with a saved version can be chosen.
4. The preview is included. If it proves slow on a phone, drop it there first; nothing else depends on it.
5. The action is on the Measurements tab only, not on the measurement form, where unsaved edits would make "these measurements" ambiguous.

### Risks

- **Wrong set, wrong cut:** the set is checked against the client's own list, and the fallback is always announced.
- **Unsaved style edits in this browser:** the page keeps them, as today, so it can differ from the preview, which draws the saved version. The page shows "unsaved". Do not discard them.
- **More than 100 sets for one client:** the list stops at 100 (existing limit), so an older one counts as "not found" and is announced.
- **Overlap with #505:** only `messages/*.json` and docs; any order works.

`needs-interactive`: no. `build:sonnet` and `size:M` are right (upper end). Depends on #504 (merged via #508).

### Deviations

1. **`useDesign` takes `string | null`** (design-picker): the dialog needs a design only after a choice, and the hook had no "off" state. A two-line change in its own package, instead of mounting a child component just to call the hook.
2. **`withClientSet` added to `pattern-options`**: one pure helper for "this client with this set"; `applyRequest` and no one else needs it, but the rule belongs next to `withClient`.
3. **`PatternPageScreen` takes `request` instead of `clientId`**; the client is `request.clientId`. The route parses the whole query with `parsePageRequest`.
4. **Arabic copy is Modern Standard Arabic and gender-neutral** (ADR-97), not the dialect of the plan's first draft.
5. **The e2e starts from an older set of the same client** (the dress is saved with her newest set). The "pattern saved for another client" case is covered by the unit tests of `applyRequest`; a second client in the e2e would only repeat sign-up steps.
