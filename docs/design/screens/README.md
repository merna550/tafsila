# Screen designs

Approved reference designs for the M1, M3 and M4 screens. **Every UI issue that builds one of these screens must match its file here.**

Source of truth: Merna's design canvases on claude.ai (private; "Tafsila — M1 screens" and the M3 canvas). These files are a copy of them. When the canvas changes, the copy here is updated in the same PR as any code that depends on it.

**M7 screens and the credits model:** `CreditsChip`, `Billing`, `Pricing`, `Paywall`, `BillingReturn`, `AdminDashboard`, `AdminUserDetail`, `AdminPayments` and `AdminProducts` were drawn for buying credits, which [ADR-535](../../decisions/535-workshop-subscriptions.md) replaced with subscriptions. Do not build from them: #565 draws the new boards. `Receipts`, `Receipt`, `SettingsConsent` and `AdminShared` stay valid.

## Images

`images/` has a rendered picture of every screen, with the sample data filled in, in two sizes:

- `<Screen>.desktop.png` (1280 px wide)
- `<Screen>.mobile.png` (390 px wide)

Look at the image first to understand the screen, then read the `.dc.html` file for exact values. If they ever disagree, the `.dc.html` file wins. Compare your built screen against both images before opening the PR.

## How to read a design file

Each `*.dc.html` file is plain HTML with inline styles, drawn in **Arabic (RTL)**, at desktop width, fluid down to phone width.

- **Layout, spacing, sizes, states:** read them from the markup. Colours and type sizes map 1:1 to the tokens in `docs/design-system/tokens.json` / `packages/ui/src/tokens.css` (for example `#0E6B65` = `primary`, `15px/22px 600` = `label`). Never copy a raw hex or pixel value into code; use the token or the `packages/ui` component.
- **Lists:** `<sc-for list="{{rows}}" as="r">` repeats its child for each item; the sample data is in the `renderVals()` function at the bottom of the file. It is **sample data only**, never seed or fixture data.
- **Text:** the Arabic strings are the approved copy. Put them in `apps/web/messages/ar.json`, never inline in JSX. English goes in `en.json` (see `docs/design/copy.md`).
- `support.js` and the `<x-dc>` / `<helmet>` wrappers belong to the canvas tool; ignore them.
- Links between files (`href="Clients.dc.html"`) show the navigation flow, not real routes. Routes are in the table below.

## Screens

| File                         | Screen                               | Route (under `/[locale]`)                                | Issue            | States shown                                                                                                                    |
| ---------------------------- | ------------------------------------ | -------------------------------------------------------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `Main.dc.html`               | Sign in / sign up                    | `/sign-in`                                               | #25              | sign-in tab, filled form                                                                                                        |
| `Verify.dc.html`             | Phone verification (OTP)             | `/verify`                                                | #26              | code half-entered, resend countdown (built, PR #116)                                                                            |
| `Clients.dc.html`            | Clients list                         | `/clients`                                               | #30              | list with 5 clients, search                                                                                                     |
| `ClientsEmpty.dc.html`       | Clients list, first visit            | `/clients`                                               | #30              | empty state (the "3 free patterns" chip is built in #377)                                                                       |
| `ClientProfile.dc.html`      | Client profile                       | `/clients/[id]`                                          | #30              | notes, 2 measurement sets                                                                                                       |
| `Measurements.dc.html`       | New measurement set                  | `/clients/[id]/measurements/new`                         | #31              | base size M, one override, one warning, one error, save disabled                                                                |
| `Guide.dc.html`              | How to measure (dialog)              | opens over the measurement form                          | #31              | bust guide                                                                                                                      |
| `Settings.dc.html`           | Settings                             | `/settings`                                              | #27              | account, display, delete account                                                                                                |
| `AdminUsers.dc.html`         | Admin: users                         | `/admin/users`                                           | #32              | stats, filter, table                                                                                                            |
| `AdminSizes.dc.html`         | Admin: size chart                    | `/admin/sizes`                                           | #32              | 2 edited cells, 1 invalid cell                                                                                                  |
| `DesignsList.dc.html`        | My designs                           | `/designs`                                               | #250             | list of 5 designs (one with no versions), first-visit empty state                                                               |
| `NewDesign.dc.html`          | New design (category)                | `/designs/new` (`?clientId=`)                            | #244             | opened from a client profile (client chip), hover card, disabled "soon" card                                                    |
| `DesignPicker.dc.html`       | Design picker                        | `/designs/[id]`                                          | #244, #246       | selected card, disabled card with its reason, option reset notice, length override fields, preview ready / updating             |
| `PatternOptions.dc.html`     | Pattern options (panel)              | tab "Options" inside `/designs/[id]/pattern`             | #247             | no client (save disabled), client and measurement set, fabric width error                                                       |
| `PatternPage.dc.html`        | Pattern page                         | `/designs/[id]/pattern`                                  | #251, #243, #249 | saved with a warning, unsaved changes, preview updating, validation failure, phone                                              |
| `VersionHistory.dc.html`     | Version history                      | `/designs/[id]/versions`                                 | #252             | versions newest first, older engine version notice, restore confirmation, read-only old version                                 |
| `VersionView.dc.html`        | Version view: "use this version" bar | `/designs/[id]/versions/[versionId]`                     | #281, #289       | bar enabled, bar disabled with its reason (unsaved changes), load error                                                         |
| `ProjectorCalibrate.dc.html` | Projector calibration (desktop only) | `/designs/[id]/versions/[versionId]/projector/calibrate` | #285             | square and two inputs, input error, result with "recalibrate"                                                                   |
| `Projector.dc.html`          | Projector view (desktop only)        | `/designs/[id]/versions/[versionId]/projector`           | #286, #287       | not calibrated, 1:1 view with piece list, verification square, line colour and width, mirror, rotate, pan, keyboard help dialog |
| `DirectCut.dc.html`          | Direct cut checklist                 | `/designs/[id]/versions/[versionId]/cut`                 | #291, #292       | numbered steps with tick boxes, curve reference drawing, piece done, error (step diagram for the current step is #292)          |
| `DirectCutPrint.dc.html`     | Direct cut print view                | `/designs/[id]/versions/[versionId]/cut` (print button)  | #291             | white sheet with empty tick boxes, curve reference, version and engine version                                                  |
| `ExportDialog.dc.html`       | Export dialog                        | opens over `/designs/[id]/versions/[versionId]`          | #289, #290       | A4 tiled / A0 / SVG options with "print at 100 %" note, building with progress, ready (test square check), error                |

The projector screens use pure black (`#000000`) as background because a black projector image emits no light; this is the only colour outside the tokens and applies to those two files only. The M4 screens were drawn by Claude as Merna\'s proxy (she delegated approval, #281).

Routes are proposals; if an issue already fixed a different route, keep the issue's route and update this table.

States not drawn (loading, server error, no results for a search) follow the shared patterns: skeletons from `packages/ui`, errors through the shared error display (ADR-72).

## Arabic and English

The product is bilingual (`ar` default, `en`), built on next-intl (#90). The designs are drawn in Arabic only. The English UI is the **same layout mirrored**, not a separate design:

- Use logical CSS only (`ms-*`, `me-*`, `ps-*`, `pe-*`, `start`, `end`, `text-start`). No `left`/`right`, no `ml-*`/`mr-*`.
- Direction comes from `<html dir>` set by the locale layout; components never hard-code `dir`, except:
  - phone numbers, emails, OTP inputs and numeric code fields are always `dir="ltr"`, in both languages;
  - measurement values and units read naturally in both (`92 سم` / `92 cm`).
- Directional icons flip with the language (back/forward chevrons, arrows). Non-directional icons (search, close, check, plus) never flip.
- Numbers use Western digits (0-9) in both languages, as in the designs.
- English text is often 20-40% longer than the Arabic. Buttons and chips must wrap or grow, never truncate a label; check every screen at 360 px width in both languages.
- The language switch in Settings changes the locale route; nothing else in the layout changes.
- Font: IBM Plex Sans Arabic (covers both scripts). Keep the type scale from the tokens for both languages.

## The logo

The logo in the designs is a **placeholder** (a teal square with a dashed cutting line and a pin head). Build it once as a `Logo` component in `packages/ui` and use that everywhere, so the real logo (after M1) is a one-file change.
