# Plan: reports screen and printable A4 report (#454)

Size M, plan:sonnet, build:sonnet. Boards: `Reports` (desktop+mobile) and `ReportPrint` in `docs/design/workshop-canvas/renders/`; the build looks at the PNGs before the markup. Data comes only from the merged #449 API (ADR-449).

### Approach

New feature `apps/web/src/features/reports/` with two routes in the workshop shell. The screen picks kind, client, period and include options, previews through `POST /api/reports/preview`, and issues through `POST /api/reports` (number `YYYY/NNN` comes from the API). The print page opens an issued report with `GET /api/reports/:id` (data regenerated, number/period/include fixed) in an A4 sheet without the app frame; "Save as PDF" is the browser print dialog (ADR-281 approach). Preview on the screen and the print page render the same `ReportSheet` component, so they cannot differ.

Sending on WhatsApp: no PDF is generated in the browser and WhatsApp links cannot attach files (ADR-410 point 6). So: issue the report with `sentVia: "whatsapp"`, then on a phone with Web Share file support share nothing extra; the rule is: open `buildWhatsAppLink(phone, text)` with a short report text (title, number, period, totals) written by a pure `reportMessageText` in the feature model. Print button: issue with `sentVia: "print"`, navigate to the print page which calls `window.print()` after load. A report is issued once per press; a double press is blocked while the mutation runs.

### Files to create / change

Create (all under `apps/web/src/`):

- `app/[locale]/(workshop)/reports/page.tsx` and `app/[locale]/(workshop)/reports/[id]/print/page.tsx` (thin pages, `add-page` skill).
- `features/reports/ReportsScreen.tsx`, `ReportPrintScreen.tsx`, `index.ts`.
- `features/reports/components/`: `ReportKindCards`, `ReportForm` (client picker, dates, include checkboxes), `PeriodPresets`, `ReportSheet` (A4 sheet, used by preview and print), `StatementTables`, `MeasurementCardSheet`, `IncomeSheet`, `PreviousReports`, `ReportActions`.
- `features/reports/model/`: `periods.ts` (presets last month, 3 months, this year, since first order, in Cairo days, max 366 days), `report-message.ts` (WhatsApp text), `include.ts`.
- `features/reports/hooks/`: `use-report-preview`, `use-issue-report`, `use-reports-list`, `use-report` (TanStack Query, keys in one file).
- `features/reports/report-print.css` (or a CSS module): `@page { size: A4; margin: 12mm }`, `@media print` hides shell, toolbar and sidebar, `print-color-adjust: exact`, `break-inside: avoid` on table rows, repeated table head, logical properties only so RTL prints right.
- Messages `ar.json` and `en.json`, namespace `reports` (copy rules from `docs/design/copy.md`; "issued from Tafsila" line included).
- `docs/test-cases/ui/reports.md`, `docs/test-cases/ui/screenshots/454/` (below), `docs/decisions/454-reports-screen.md`.

Change:

- `features/workshop-shell/nav.ts`: add `entry("reports")` to the `workshop` section and `"/reports"` to `WORKSHOP_PATHS`; add the `reports` item to `NAV_ITEMS` in `shared/layout/AppNav` (+ ar/en nav label). Update `nav.test.ts` and `WorkshopShell.test.tsx` (currently asserts `/reports` is absent). The print route must NOT draw the shell: exclude `/reports/*/print` in `isWorkshopPath` (frame hidden there too, screen only needs the sheet).
- Client page "period report" button: `features/clients/components/profile/` slot opens `/reports?client=<id>&kind=client_statement` and the screen pre-selects that client.
- `docs/SRS.md` FR-WS-12 / FR-WS-13 status, `docs/CONTEXT_MAP.md` row if needed, `docs/milestones/M10-workshop-management.md` table, CLAUDE.md status line if the next step changes.

No schema, migration or API change. Postman/OpenAPI unchanged (#449 covered them).

### Reuse (checked)

- Data and types: `@tafsila/schemas` `report.ts` (kinds, `reportIncludeSchema`, `MAX_REPORT_DAYS`, response schemas) and the API routes of #449. Nothing new on the server.
- API client and query helpers: `shared/api`, `shared/query` (same pattern as `features/orders/hooks`).
- Client picker: reuse the `clients` feature search/list hook and `ClientSearch` (checked: it is a filter box for the list; if it does not fit a combobox, reuse `use-clients` and `@tafsila/ui` select/combobox — create nothing parallel).
- Money/date formatting: `shared/format` and `@tafsila/utils` (EGP piastres, Cairo dates). No local formatters.
- WhatsApp link: `buildWhatsAppLink` in `@tafsila/utils`. The `whatsapp-send` dialog is order-bound (`WhatsAppTarget.orderId`, message kinds stage/payment/appointment) and does not fit a report; so only the link builder is reused, `reportMessageText` is new (one small pure function).
- `shared/whatsapp/share-file.ts`: not used, there is no PDF file to share (decision below).
- Print approach: pattern of `features/direct-cut/components/PrintView.tsx` / `PrintSheet.tsx` (toolbar not printed, sheet always printed). Its CSS is specific to pattern sheets, so `ReportSheet` has its own print CSS but the same toolbar/sheet split.
- UI: Button, Card, Checkbox, Input, Select, Table, EmptyState, skeleton and error components from `packages/ui` (see "Which component for what"). Payments UI #447 and the profile #431 are not merged yet for payments; follow `features/stock` and `features/workshop-profile` for layout.
- Workshop header on the sheet (name, area, phone, logo) comes from `reportHeaderSchema` in the API response; no second profile fetch.

### Rules the build must follow

- Tokens only: no hex, rgb, px colours or shadows; board hex values are never copied (canvas brand differs). Print CSS also uses tokens (`var(--...)`), with a plain black/white fallback only through tokens.
- Print CSS for A4 as above; `ReportSheet` is the single source for screen preview and print.
- Arabic RTL and English LTR, logical CSS properties, `dir` from locale, Latin digits rule per `copy.md`.
- Sidebar entry "Reports" in the workshop-shell nav, active on `/reports`.
- Every function, component and type with a JSDoc purpose comment.
- Permissions: the API answers 403 for missing `reports`/`money`; the screen shows the existing forbidden/error display, hides the money kinds when the preview returns 403, and does not crash.
- `team_production` card is not shown (API refuses it; #455 adds it).
- Tests: no hardcoded IPs or hosts in tests; base URL from Playwright config / `packages/config/env.ts`, ids and data from `e2e/support` helpers (note: existing `mailbox.ts` default is not an example to copy).

### Decisions (written by the build as `docs/decisions/454-reports-screen.md`)

1. "Send on WhatsApp" = report text link, no PDF share, because the browser has no PDF generator and the print dialog is the PDF path (ADR-281, ADR-410 point 6); revisit if #455/Merna wants real PDF files.
2. Print/WhatsApp both issue the report first (number + log); the preview never takes a number.
3. Print page route `/reports/[id]/print`, opened for any logged report, also from "previous reports".
4. Presets are computed in Cairo days; "since the first order" uses the oldest order date of the client (or of the workshop for income) capped to 366 days with a visible note when capped.

### Test plan

Unit (Vitest): `periods.ts` (last month across year end, 3 months, this year on 1 Jan, since-first-order capped at 366 days, from<=to); `report-message.ts` (statement with remaining, no remaining, card, income; Arabic and English; length < `WHATSAPP_TEXT_MAX`); include mapping; nav.test (reports entry present, `/reports` in workshop paths, print route excluded); WorkshopShell test updated; component tests for `ReportForm` (client required for client kinds, disabled preview when invalid, include switches off a part: the table is absent), `ReportSheet` for each kind with fixture data from `@tafsila/test-fixtures`, empty states (no orders in period), 403 and error states.
e2e (Playwright, ar and en): sign in, create/seed a client with an order and a payment, open `/reports`, choose client statement, pick a preset, preview shows totals, press print (stub `window.print`), see number `YYYY/001` in "previous reports", open its print page and check header, client box, both tables and footer line; measurement card and income happy paths; second issue gives `/002`; client page "period report" opens the screen with the client chosen; mobile viewport check. Visual: A4 snapshots (`page.emulateMedia({media:"print"})`, pdf-size viewport) of the three kinds, ar and en, via the existing snapshot setup (Docker rules of #99).
Manual cases (docs/test-cases/ui/reports.md): TC-UI-454-01 pick kind and client; -02 presets and date limits; -03 include checkboxes change the preview; -04 preview takes no number; -05 print issues a numbered report and prints A4 in ar; -06 same in en; -07 WhatsApp opens the link with report text; -08 previous reports list and reopen; -09 forbidden user (no `money`) sees no statement; -10 client page shortcut; -11 mobile layout.

### Screenshots (required)

`docs/test-cases/ui/screenshots/454/`: reports screen and print page (and the empty and error states), in ar and en, desktop and mobile (`<name>.<ar|en>.<desktop|mobile>.png`, as in 445). A `README.md` there lists every difference between the shot and the board render (layout, copy, tokens vs board colours, anything dropped or added) and why. The PR body links it.

### Docs to update

SRS FR-WS-12/13 status, M10 brief row, `docs/frontend/` note on print CSS if a shared helper appears, test-cases index, learning log if the repo keeps one, the decision file above.

### Risks

- RTL print: logical properties and a print screenshot in ar catch flipped tables.
- Long statements break across pages: repeated table head, rows not split, tested with a 60-row fixture.
- Money role missing: handled from the API 403, tested.
- #447 payments page is not merged, so the "payments" link on the board is left out; no dead links.
- Number gaps: none, the API issues the number; the screen only issues on an explicit press.

### Interactive check

`node scripts/needs-interactive.mjs` on the files to create or change returned `no`; the dispatcher may build it.

Labels left unchanged as asked (status:plan-review, plan:sonnet, build:sonnet, size:M). Approval: Merna sets `status:ready`.

## Deviations

- **Print route outside the workshop shell by a route group, not by `isWorkshopPath`.** The print page lives in a new `(print)` group whose layout only checks the session, so it never draws the sidebar. `/reports` stays in `WORKSHOP_PATHS` (so `AppFrame` draws no top bar on it either); the plan's "exclude `/reports/*/print` from `isWorkshopPath`" would have put the old top bar back on the sheet.
- **Include checkboxes follow the API, not the board.** The API's `include` has `orders`, `payments`, `totals`, `notes`; the board's "measurements" and "workshop logo and details" have no API field, so they are not shown (the header is always on). Each kind shows only the switches that change it.
- **`ClientSearch` not reused for the picker.** It is a list filter box; the picker is the shared `Select` over `useClients` (first 100 clients, exported through the clients index).
- **`cairoToday` moved to `shared/format`** (it was private to `features/payments`) because reports need it too; payments imports it from there.
- **`formatCairoDayYear` added to `shared/format`:** a kept paper needs the year in every date; the existing day formatter drops it.
- **Report types added to `@tafsila/schemas`** (`StatementOrder`, `StatementPayment`, `MeasurementCard`): types only, no API change.
- **Visual snapshot criterion.** `apps/web` has no pixel-baseline setup (only Storybook has one), so the A4 check is structural (`e2e/reports-print.spec.ts`: print media, 210 mm width, one page per kind, heading row repeats, rows never split, 60-row statement runs over pages) plus checked-in screenshots; no `toHaveScreenshot` baseline.
- **`.gitignore`: `reports` anchored to `/reports`.** The bare pattern ignored every folder named `reports`, including `features/reports`.
- **Client picker "since the first order" uses two `/orders` reads** (total, then the last row) because the list has no sort option.
