## Plan for #504 (plan:sonnet, build:sonnet, size L -> **M** after the split)

Based on `main` at c186b5c (after #499 and #501).

### Findings

1. **`PhotoToPattern` is the confirm screen.** The board is step 2 of the photo flow, "review what we understood": the photo plus feature rows with confidence. That is today's `/designs/[id]/confirm`, which this issue lists under "no board yet". The upload and analysing screens are the ones without a board.
2. **`GeneratePattern` is not the analysing step.** It is a dialog over a client's measurements (choose one of my patterns, ease, preview). It does not exist today, so it is new behaviour, not a restyle.
3. **`Library` and `NewPattern` map to existing screens** (`/designs`, `/designs/new`), but show some data and actions the product does not have (table below).

### Split

| Issue           | Content                                                                               | Size |
| --------------- | ------------------------------------------------------------------------------------- | ---- |
| **#504 (this)** | All `/designs/**` pages move into the workshop shell; `Library` and `NewPattern` look | M    |
| **#505**        | `PhotoToPattern`: upload, analysing and review in one look. Depends on #504           | M    |
| **#506**        | `GeneratePattern` dialog from a client's measurement set. Depends on #504             | M    |

For this issue, "the four screens match the boards" is therefore read as **`Library` and `NewPattern`**; the other two boards are accepted in #505 and #506. The photo and confirm screens only change frame here.

### Approach

1. **Move the routes, URLs unchanged:** `(dashboard)/designs/**` -> `(workshop)/designs/**`, the whole folder, so the screens without a board also get the shell. `(projector)/designs/**` stays where it is.
2. **`WORKSHOP_PATHS` += `"/designs"`**, so `AppFrame` drops the old top bar. The sidebar entry "My designs" already exists and becomes active through `isActive`. The prefix also matches the projector pages. The projector view is `fixed inset-0`, so it is covered, and the calibration page has its own `<main>`; they would lose only the old top bar and its connection banner, which the projector layout says it does not want. Check both by screenshot.
3. **Fix printing:** the direct-cut page prints with `window.print()`. At A4 width the `md:` rules apply, so the dark sidebar would print and take 256px. Add `print:hidden` to the `<aside>` and `print:p-0` to `<main>` of `SidebarShell`. This is a regression caused by the move, not an optional extra.
4. **Library (`/designs`)**
   - Header: title, count, the board's description line, "From a photo" (secondary link to `/designs/new/photos`) and "New pattern" (primary).
   - Filter row: client filter and search, as on the board's row.
   - Card: drawing area on top with a version badge, then title, meta line (type and client), then last change and state. Grid `sm:2 / lg:3` columns, one column on phones.
   - Delete stays, as a small button in the card footer outside the card's link, with its dialog unchanged.
5. **New pattern (`/designs/new`)**
   - Stays a page (deep links with `?clientId=` and the browser's back button keep working), drawn as the board's panel: a card of about 860px, "New pattern / Where do we start?", and a close link to `/designs`.
   - Three start cards: **from a photo** (highlighted, link to `/designs/new/photos`), **from a basic block** (link to the garment-type group below, `#garment-type`), **copy one of mine** (disabled, "Soon").
   - Below them the existing `CategoryStep`. One click still creates the design and opens the editor. The client chip stays.

### What the boards show and this issue does not build

"Behaviour, API and data flow unchanged" wins over the board here:

| Board                                          | Here                                                             | Why                                                                                                    |
| ---------------------------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Category tabs with counts                      | Not shown                                                        | `GET /api/designs` has no category filter, and filtering only the loaded page would give wrong results |
| "Used in N orders", "from a photo", ease       | Not shown                                                        | not in the list response; the card shows client, last change and state instead                         |
| Real pattern pieces on the card                | Garment drawing (`OptionIllustration`)                           | real pieces need one engine run per card                                                               |
| Abaya, trousers, basic-block entries           | Not shown (trousers stay "Soon")                                 | not drawn by the engine (SRS §1.2)                                                                     |
| "Copy one of mine"                             | Disabled, "Soon"                                                 | no copy endpoint; a link to the list would promise something false                                     |
| Garment type and starting measurements selects | Type = the existing cards; measurements stay on the pattern page | a second way to choose the same thing                                                                  |

If Merna wants the tabs, the order count or copying, each needs a small API issue.

### Files

**Move** (contents unchanged): `apps/web/src/app/[locale]/(dashboard)/designs/**` -> `apps/web/src/app/[locale]/(workshop)/designs/**` (11 pages)

**Change**

- `apps/web/src/features/workshop-shell/nav.ts`, `nav.test.ts` (today it asserts `/designs` is **not** a workshop path: flip it), `WorkshopShell.test.tsx`
- `packages/ui/src/app-shell.tsx` (print classes)
- `apps/web/src/features/designs/DesignsScreen.tsx`, `components/{DesignsHeading,DesignsFilters,DesignsList,DesignRow}.tsx`, `components/designs-components.test.tsx`
- `apps/web/src/features/design-picker/CategoryStepScreen.tsx`, `components/CategoryStep.tsx` (id and heading), `components/design-picker-components.test.tsx`
- `apps/web/messages/{ar,en}.json` (`designs.description`, `designs.fromPhoto`, `designPicker.start.*`)
- e2e: `designs-list`, `design-picker`, `upload-design`, `direct-cut` specs

**Create**

- `apps/web/src/features/design-picker/components/StartCards.tsx`: the three start cards. Checked `OptionCardGroup`: it is a radio group with a centred label and no description, while two of these cards are links; bending it would break its radio pattern. Checked `Card`: a plain container, so use it inside if it fits.
- `docs/decisions/504-designs-in-workshop-shell.md`, `docs/test-cases/ui/504-designs-workshop-look.md`

**Do not touch:** pattern page, versions, compare, cut, projector, export, upload, analysing and confirm components. One exception: see the 1024px risk.

### Reuse

- Shell: `(workshop)/layout.tsx`, `WorkshopShell`, `requireSignedIn`, as they are.
- UI: `PageHeader` (`description`, `actions`), `Card`, `Badge`, `Input`, `Select`, `SearchIcon`, `EmptyState`, `BUTTON_VARIANT_CLASSES`. "From a photo" uses the localized `Link` with those classes, as `NewPatternLink` does.
- Data: `useDesigns`, `toDesignRow`, `NewPatternLink`, `useDesignsFilters`, `useDeleteDesignAction`, `useCreateDesign`, `ClientChipSlot`, `OptionIllustration`, `DesignStatusBadge`. No new hook or model.
- No schema, migration, endpoint or OpenAPI change.

### Test plan

**Unit**

- `nav.test.ts`: `/designs`, `/designs/new/photos` and `/designs/abc/pattern` -> true; `/designsx` -> false.
- `WorkshopShell.test.tsx`: on `/designs/new` the "My designs" entry has `aria-current="page"` and no other entry does.
- `DesignRow`: 3 versions, client and `warn` -> badge, client name and state text; 0 versions and no client -> "No version", no client line; the delete button is not inside the link.
- `DesignsHeading`: both links with the right `href`; first visit (0 designs) keeps only the empty state's action.
- `StartCards`: photo link href; copy card disabled with the visible text "Soon".

**E2E** (ar and en, desktop and mobile projects)

- `designs-list`: existing steps, plus `workshop-shell` visible and the nav entry current.
- `design-picker`: existing steps; `/designs/new?clientId=` still shows the chip, and one click on "dress" opens the editor.
- `upload-design`: enters through the photo start card instead of the old text link.
- `direct-cut`: with `emulateMedia({ media: "print" })` the sidebar is hidden and the sheet visible.
- At 390px on `/designs`, `/designs/new` and `/designs/[id]/pattern`: `scrollWidth <= clientWidth`.
- Run unchanged as regression: `confirm-design`, `pattern-page`, `version-compare`, `chat-edit`, `projector`, `projector-calibration`, `fabric-recommend`, `orders-details`.

**Visual:** `apps/web` has no `toHaveScreenshot` baselines, so nothing to renew. Check that the `packages/ui` stories stay unchanged. Attach to the PR: both screens in ar at 1280 and 390, one in en, plus one frame-only picture each of the pattern page, confirm and cut pages.

**Manual (draft)**

- TC-UI-504-01 library in the shell, entry active · -02 search and client filter · -03 delete, cancel and confirm · -04 first visit, empty state · -05 new pattern from the client profile keeps the client · -06 photo card opens the photo step · -07 "copy" is disabled and says so · -08 print the cut sheet: no sidebar · -09 projector and calibration open with no sidebar · -10 phone 390px, ar and en · -11 keyboard order and focus on both screens

### Docs

Decision and test-case files above; `docs/test-cases/ui/250-designs-list.md` where steps change; `docs/frontend/README.md` (design-picker and designs areas); `docs/ARCHITECTURE.md` line 34 (route path); `docs/CONTEXT_MAP.md` (one row); M10 brief board map rows for `Library`, `NewPattern`, `PhotoToPattern` and `GeneratePattern` (they still say "with brand stage 2" or "existing flow") and the issue list (#504-#506); SRS FR-DES-08 status note.

### Decisions (cheap to reverse, no `needs:decision`)

1. All `/designs/**` pages join the workshop shell now, ahead of brand stage 2 (narrows ADR-407 point 3 for these pages). Pattern pages therefore turn indigo through the tokens; engine output and exports do not change.
2. `/designs/new` stays a page, not an intercepted modal.
3. The names stay "تصاميمي" / "My designs" (glossary and this issue) instead of the board's "باتروناتي".
4. Board copy is rewritten to `docs/design/copy.md`: no imperatives addressed to a woman ("ابحثي", "ارفعي"), Western digits.

### Risks

- **Less width:** the sidebar takes 256px, so at 1024px the pattern page has about 700px for viewer and side panel. Check it at 1024 and 1280. If the viewer drops below about 400px, move only that row's breakpoint from `lg:` to `xl:` in `PatternPageScreen.tsx`.
- **Overlap with #503:** both touch the `(dashboard)` group. Any order works. Whichever merges second deletes the empty `(dashboard)/layout.tsx` and, if nothing imports it, `AppNav` with its test (keep `NAV_ITEMS`: the sidebar uses it).
- **e2e selectors:** many specs create designs through `startDesign` (`support/pattern.ts`), which clicks the category radio. Keep it an always-visible radio with the same name.
- **Colours on pattern pages:** compare overlay, validation report and chat are now shown in the workshop theme. Check contrast in the screenshots; fix only through tokens.

`needs-interactive`: no. `build:sonnet` is right. Depends on #407 (closed).

---

_Generated by [Claude Code](https://claude.ai/code)_

## Deviations

- The garment-type group is wrapped in a `section#garment-type` inside `CategoryStepScreen` instead of changing `CategoryStep` (an id and a heading on the wrapper do the same job with one file less).
- The badge on the card drawing shows the version count (the board shows a version badge); the garment type moved into the meta line.
- After #503 emptied the `(dashboard)` group, its layout and the `AppNav` bar were deleted; `NAV_ITEMS`/`isActive` moved to `shared/layout/nav-items.ts`.
