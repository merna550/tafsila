# Plan for #505: photo flow in the workshop look

## Plan for #505 (plan:sonnet, build:sonnet, size M)

Based on `main` at e28b004 (after #508). Routes are already in `(workshop)/designs/**`; the shell is not part of this issue.

### Findings

1. The board draws step 2 only (review). Upload and analysing take the same header and the board's surfaces.
2. The signed-URL endpoint exists (`GET /api/designs/{id}/photos`, schema `designPhotosResponseSchema`, `packages/schemas/src/design-photos.ts`). No API, schema, migration or OpenAPI change.
3. The flow never shows a "measurements" step (confirm goes straight to `/designs/[id]/pattern`, measurements live on the pattern page). Steps 3 and 4 are labels only and are never current in these three screens.

### Approach

1. **Shared header `PhotoFlowHeader`** (title "Pattern from a photo", exit link to `/designs`, 4-step indicator). Replaces `PhotoBreadcrumb` and `ConfirmBreadcrumb` on all three screens. Props: `current: "photo" | "review"`. Photo step and analysing -> `photo` current; confirm -> `photo` done, `review` current, the rest upcoming. The current step carries `aria-current="step"`; done steps show a check icon plus text, upcoming steps their number (state never by colour alone). Wraps on 390px.
2. **Photo step** (`/designs/new/photos`): header, then the existing `CategoryChoiceGroup`, `PhotoPicker`, `StartPanel`, `TipsCard`, restyled to the board's surfaces (soft panel, rounded drop zone). No behaviour change.
3. **Analysing** (`/designs/[id]/analysing`): header, `AnalysisPanel` and `AnalysisSteps` keep polling, retry and the slow/failed paths; surfaces only.
4. **Confirm** (`/designs/[id]/confirm`): two panes under the header. Photo pane (soft panel, caption "The photo you added", front photo; back and side as small thumbnails if present); review pane (title "This is what we understood", one subtitle line, then the feature rows, then the bottom bar). Stacked on phones, photo first and capped in height so the rows stay reachable; side by side from `lg`. Feature row = name, current value, confidence text ("Sure" / "Not sure, check it"), **keeps** "Looks right" and "Change" and the option cards (FR-DES-04). Not-sure rows stay outlined and keep their text note. Bottom bar: "Another photo" (secondary, to `/designs/new/photos`) and "Next: choose measurements" (primary, still disabled while rows under 0.6 are unconfirmed; the "N left" status text stays).
5. **Photo data:** new `useDesignPhotos(designId)` in `upload-design/hooks`, `staleTime` 240 000 ms (URLs last 5 minutes), `refetchInterval` 240 000 ms, `refetchOnWindowFocus` on, so a tab left open never shows an expired URL. A failed list or a failing `<img>` (`onError`) shows a neutral "Photo not available" placeholder; the rows and "Next" are never blocked by it.
6. Not built (board only): boxes on the photo (no coordinates), abaya and "blouse with skirt" cards. The board's "Sure/Not sure" chips are rendered as text from the existing `ConfidenceBadge` logic, not new data.

### Files

**Create**

- `apps/web/src/features/upload-design/components/PhotoFlowHeader.tsx`: header plus steps. Checked `Breadcrumb` (path, not steps) and `SectionNav` in design-picker (section tabs of the editor, buttons, no done state, bound to editor sections): neither fits; the 4-step list is small and used by 3 screens, so it is one component in `upload-design`, imported by `confirm-design` through the feature's `index.ts`.
- `apps/web/src/features/upload-design/hooks/use-design-photos.ts`: checked `useOrderPhotos` (same pattern, different endpoint and schema, key under `designKeys`); copying its shape, not calling it.
- `apps/web/src/features/confirm-design/components/PhotoPane.tsx`: checked `OrderPhotosCard` thumbs (order photos with delete/add, wrong data and actions).
- `docs/decisions/505-photo-flow-workshop-look.md`, `docs/test-cases/ui/505-photo-flow.md`

**Change**

- `PhotoStepScreen.tsx`, `AnalysingScreen.tsx`, `components/{DropZone,PhotoGrid,PhotoTile,TipsCard,StartPanel,AnalysisPanel,AnalysisSteps}.tsx` (classes only, plus StartPanel layout), `upload-design/index.ts` (export header and `useDesignPhotos`)
- `ConfirmScreen.tsx`, `ConfirmBody.tsx` (two-pane layout, takes the photo pane as a slot or renders it), `components/{FeatureCard,ContinueBar,SummaryHeader,FailedPanel,UnsupportedPanel}.tsx`
- `entities/design/design-keys.ts` (+ `photos` key)
- `apps/web/messages/{ar,en}.json` (`uploadDesign.header.*`, `confirmDesign.photo.*`, `confirmDesign.subtitle`, `confirmDesign.another`; copy rewritten to `docs/design/copy.md`: no imperatives to a woman, Western digits)
- Delete `PhotoBreadcrumb.tsx`, `ConfirmBreadcrumb.tsx` and their test cases once unused.
- Tests: `upload-design-components.test.tsx`, `confirm-design-components.test.tsx`, e2e `upload-design.spec.ts`, `confirm-design.spec.ts`

**Do not touch:** `start-analysis.ts`, `use-analysis-status.ts`, `confirm-state.ts`, engine, API.

### Reuse

`PageHeader`, `Card`, `Badge`, `Button`, `BUTTON_VARIANT_CLASSES`, `CheckIcon`, `CloseIcon` (if exported; else the icon the shell uses) from `@tafsila/ui`; `OptionIllustration`/choice cards inside `FeatureEditor` unchanged; `ConfidenceBadge`, `canContinue`, `remainingPaths`, `useValueLabel`; `apiRequest` + `designPhotosResponseSchema`; `useAnalysisStatus`, `useDesign`; localized `Link`. Tokens only, no board hex values.

### Test plan

**Unit**

- `PhotoFlowHeader`: `current="review"` -> exactly one `aria-current="step"` (review), photo step has a check; `current="photo"` -> photo current, others none; exit link href `/designs`.
- `PhotoPane`: 3 photos -> front large, 2 thumbs; empty list -> placeholder text; `img` error event -> placeholder; no `<img>` without alt.
- `useDesignPhotos`: schema parsed; failing request -> `isError`, no throw into the screen (renderHook with a mocked fetch).
- `ContinueBar`/`FeatureCard`: existing cases still pass; 0.59 confidence -> outlined, text "Not sure", button disabled; after confirm -> enabled.
- `ConfirmBody`: photo pane failing does not change `canContinue`.

**E2E** (ar and en, desktop + mobile)

- `upload-design`: header on `/designs/new/photos` (photo step current) and on analysing; existing upload -> analysing -> confirm path green.
- `confirm-design`: photo visible (stubbed signed URL); route `**/photos` to 500 and to a broken image -> review still works and "Next" still gates on low-confidence rows; "Another photo" goes to `/designs/new/photos`; edit with option cards still changes the value.
- 390px on the three screens: `scrollWidth <= clientWidth`; targets >= 44px for the buttons and the exit link.
- Regression unchanged: `design-picker`, `pattern-page`.

**Visual:** no `toHaveScreenshot` baselines in `apps/web`. Attach ar screenshots at 1280 and 390 for all three screens (acceptance), one en.

**Manual (draft)**
TC-UI-505-01 header and steps on the three screens · -02 upload 1 and 3 photos · -03 analysing, slow, failed and retry · -04 review shows my photo · -05 photo fails to load, review still works · -06 leave confirm open over 5 minutes, photo still loads · -07 low-confidence row outlined, "Next" disabled until confirmed · -08 change a feature with the option cards · -09 another photo · -10 phone 390px ar/en · -11 keyboard order and focus

### Docs

Decision file and test-case file above; `docs/test-cases/ui/` files of upload and confirm where steps change; `docs/decisions/342-*.md` point 6 gets a "closed by #505" line (as a note in the new decision file, not an edit of the old ADR); `docs/frontend/README.md` (upload-design, confirm-design areas); `docs/CONTEXT_MAP.md` row if it lists these features; M10 brief board map row `PhotoToPattern` (#505 built); SRS FR-DES-03 status note.

### Decisions (cheap to reverse, no `needs:decision`)

1. The header sits inside the workshop shell's content area, not as a full-screen takeover as on the board (the issue says "inside the shell").
2. Steps "measurements" and "pattern" are shown as upcoming labels only; they do not match separate routes today.
3. Feature rows keep explicit "Looks right"/"Change" buttons instead of the board's always-visible chip rows: confirmation is a rule (low confidence blocks "next") and chips would hide it. Option cards open on "Change", as now.
4. Analysing marks the photo step current (it is still part of getting the photo understood).

### Risks

- **Signed URL expiry:** handled by the 240 s refetch; test with a faked clock.
- **Tall photo on phones** pushing the rows down: cap the pane (`max-h` with `object-contain`).
- **Selectors:** e2e looks up cards by `data-testid="feature-card"` and `data-state`; keep both.
- **Shared components:** `FeatureEditor` is reused by the picker; do not restyle it.

`needs-interactive`: no (checked `ConfirmBody.tsx`). `build:sonnet` and `size:M` are right. Depends on #504 (merged via #508).

---

_Generated by [Claude Code](https://claude.ai/code)_

## Deviations

- `PhotoPane` gets the confirm body as a slot (`photoPane`) from `ConfirmScreen`, so `ConfirmBody` stays free of data loading and its static tests need no query client.
- Exit link uses `Link` with `BUTTON_VARIANT_CLASSES.secondary` instead of the text link style.
- `ConfidenceBadge` kept as is ("High · 96

## Deviations

- `PhotoPane` is given to `ConfirmBody` as a slot (`photoPane`) by `ConfirmScreen`, so `ConfirmBody` stays free of data loading and its static tests need no query client.
- The exit link uses `Link` with `BUTTON_VARIANT_CLASSES.secondary` instead of the text link style.
- `ConfidenceBadge` is kept as is ("High · 96%"), not reworded to "Sure / Not sure": it carries the percent the tests rely on.
- The photo step and analysing screens keep a visually hidden `h1` / the analysing `h1`, because the shared header title is not a heading.
