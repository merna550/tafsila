# Plan #448 — Workshop home (FR-WS-10, board `Home`)

Built on merged #427 (order numbers, `next_appointment_at`), #438 (payment reports: `paymentSummary`, `outstandingByClient`), #434 (WhatsApp dialog) and the workshop shell. I looked at `renders/Home.desktop.png` and `Home.mobile.png`.

### Approach

One read-only route `GET /api/workshop/home` that **composes the two existing report services** and adds only what is missing (order counts, clients, today's appointments). One screen `features/workshop-home` shown at `/[locale]/home` inside the workshop shell; the sidebar gets "Home" as its first entry.

- Money (collected this month, change vs last month, owed, late, monthly 6 months, late top 5) comes from `paymentSummary()` and `outstandingByClient()` in `packages/api/src/services/order-payment-reports.ts` (ADR-438: Cairo days, voids excluded, late rule). Home does NOT recompute them, so home and the payments page can never disagree. "Change from last month" = `monthly[5]` vs `monthly[4]` (percent, null when last month is 0).
- New data (one repository method, memory + Postgres adapters, run as the user via `withUser`/RLS like ADR-438): open orders (stage ≠ delivered), delivered this week (from the last `stage` event to `delivered`, ADR-427 point 4; week = Cairo, Saturday start), clients created this month and total, orders per stage, today's appointments (`next_appointment_at` on today's Cairo day, with time, client, order title and stage). "Today" always from the Clock port.
- Late payments: take `outstandingByClient().items` where `daysLate > 0`, first 5 (already biggest first). Each row carries order id/number/title and `remainingPiastres` of the late order (the existing item has the client total; if the late order's own remainder is needed, add it to the same item as an optional field rather than a second query).

### Files

Create

- `packages/schemas/src/workshop-home.ts` (+ test, export in index): `workshopHomeSchema` { collected {thisMonthPiastres, lastMonthPiastres, changePercent|null}, owed {piastres, lateCount}, orders {open, deliveredThisWeek, byStage[5]}, clients {newThisMonth, total}, appointmentsToday[], monthly[6], lateTop[≤5] }. Reuses `REPORT_MONTHS`, `orderStageSchema`, the monthly shape from `paymentSummarySchema`.
- `packages/api/src/ports/workshop-home-repository.ts`, `adapters/memory` and `adapters/postgres` implementations (counts only).
- `packages/api/src/services/workshop-home.ts` (+ unit test), `packages/api/src/routes/workshop-home.ts` (+ route test: auth, shape, empty workshop, another workshop's data never visible). Wire in the container and the app router.
- `apps/web/src/features/workshop-home/`: `WorkshopHomeScreen.tsx`, `components/` (`HomeHeader`, `HomeStatCards`, `OrderStageBar`, `TodayAppointments`, `MonthlyCollectedChart`, `LateRows`), `hooks/use-workshop-home.ts`, `model/home-view.ts` (percent, week, formatting), `index.ts`, tests. Route `apps/web/src/app/[locale]/(workshop)/home/page.tsx` and dev route `dev/workshop/home/page.tsx` (same pattern as `dev/workshop/stock`).
- `apps/web/e2e/workshop-home.spec.ts`.

Change

- `apps/web/src/features/workshop-shell/nav.ts`: add `entry("home")` first in the workshop section and `"/home"` to `WORKSHOP_PATHS`; `NAV_ITEMS` in `shared/layout` gets the `home` item (icon from `packages/ui` icons), plus nav.test and shell test.
- Start page: the signed-in landing/redirect goes to `/home` (build asks `code-search` where `next` defaults to `/dashboard` and changes only that). Marketing `/` stays.
- `apps/web/messages/{ar,en}.json`: `workshopHome.*` and `workshopShell` nav label.
- `packages/api` OpenAPI + Postman (`pnpm api:openapi`, `pnpm api:postman`), seed data (a few orders with appointments today and one late payment so the screen is not empty).

### Reuse (nothing duplicated)

- Money logic: `paymentSummary`, `outstandingByClient`, `domain/payment-reports.ts`, `cairoDay` — checked; a new SQL for money would duplicate ADR-438 rules in two places.
- Cards: `StatTile` (`packages/ui/src/stat-tile.tsx`) inside a `dl`; `Card`, `Badge`, `Button`, `Link`, `Table`, `PageHeader`, `Input`, `Skeleton/EmptyState/ErrorState` via `DataState` (ADR-72).
- WhatsApp reminder: `OrderWhatsAppButton` from `features/orders/OrderWhatsAppActions.tsx` with the `payment reminder` kind of `features/whatsapp-send` (ADR-434) — the "remind" use is already built for it; needs the order, so the late row gives the order and the button loads the client phone.
- Stage colours: the existing `--color-order-*` tokens (`packages/ui/src/tokens.css`) and the stage label/colour mapping in `features/orders` (`OrderStageTrack` / `model/order-view.ts`); import it, do not copy.
- Money/date formatting: the helpers already used by Payments/Orders (`packages/utils` / `shared/format`); build confirms the name with `code-search`.
- Search box: submits to `/orders?q=` (orders `q` already matches title, client name and number, ADR-427 point 7). Clients are found from the order list's client name; no new search API. Create: "new order" opens the existing `OrderFormDialog`.
- Create entries: the **chart** has no shared component (`packages/ui` has none; checked `index.ts` and design-system.md). Build a small `MonthlyCollectedChart` inside the feature from plain divs/SVG and tokens (current month in brand, others soft); promote it to `packages/ui` only if reports (#453/#454) needs it too — decided now: keep in the feature, #454 may promote it. The stage bar is a feature component for the same reason (one use).

### Screen rules

- **Tokens only**: colours, radii, spacing, fonts from tokens/Tailwind theme; never a hex value from the board (workshop theme #407 is already scoped). Stage bar uses `order-*` tokens; bars use brand / brand-soft tokens.
- Arabic/English, RTL/LTR with logical properties; Western vs Arabic digits follow the locale (as the other screens). Money in EGP formatted from piastres.
- Chart: `role="img"` with a text alternative summarising the six months, plus a visually-hidden data table; each bar has a value label; the stage bar has a legend with counts (colour never alone). Per the dataviz rules: one hue family, direct labels, no tooltip-only info, readable at 360 px (mobile: bars shrink, legend wraps).
- Empty states for a new workshop: zero cards show 0, "no appointments today", chart with zeros and a hint, no late payments message, "create your first order" action.
- Mobile (< 640 px): cards stack in one column, tables become card rows (same rule as #437), "new order" under the search.
- Not built / known gaps from the render (to list in the screenshots README): the "Team" and "Tools" sidebar entries until their issues; the "open the board" link goes to `/orders` board view.

### API contract

New `GET /api/workshop/home` (auth required, no query). Errors: `UNAUTHENTICATED`, `INTERNAL_ERROR`. No migration (queries on `orders`, `order_events`, `clients`, `order_payments`; check the existing indexes cover `next_appointment_at` and `(owner/workshop, stage)`; if not, one small index migration with a pgTAP check). No new error codes.

### Tests

- **Schemas**: valid and invalid bodies, 6 months required, ≤ 5 late rows.
- **Service unit** (fixed clock, Cairo midnight edges): 2026-12-17 22:30 UTC is already the 18th in Cairo; change percent with last month 0 → null; delivered-this-week boundaries (Friday/Saturday); stage counts add up to open orders; appointments only today; voided payments excluded; empty workshop returns zeros and 6 months.
- **Route/integration** (memory + Postgres adapter test as the other reports): seed numbers equal `GET /order-payments/summary` and `/outstanding` (the acceptance "every number equals the API"); another workshop's rows never appear; 401 without token.
- **Component tests**: each card, stage bar (counts, tokens classes), chart text alternative and hidden table, late rows with the reminder button, empty states, loading/error.
- **e2e** (`workshop-home.spec.ts`, ar and en, desktop and mobile projects): sign up, create a client and an order with a deposit and an appointment today, record a payment → home shows the same collected/owed numbers as the payments summary, the stage bar count, the appointment row; late row shows a WhatsApp reminder that opens the dialog; "new order" opens the form; sidebar "Home" is active; empty workshop shows empty states. Use `projectLocale`, `baseURL` and relative paths only: **no hard-coded IP addresses or ports in tests** (`localhost`/`127.0.0.1` literals not allowed; the repo's `baseURL` and the API origin come from config/env).
- **Visual**: snapshot of the screen in the dev route for ar/en desktop/mobile.

### Screenshots (required)

`docs/test-cases/ui/screenshots/448/` with Playwright (chromium) against `/dev/workshop/home` with the API mocked: `home.<ar|en>.<desktop|mobile>.png` (desktop 1280 px, mobile 390 px), plus `empty.*` and `late-reminder-dialog.*`. A `README.md` in that folder lists each file and compares it with `renders/Home.desktop.png` / `Home.mobile.png`, listing every difference (like `screenshots/437/README.md`), at least: sidebar entries not yet built, the chart and its text alternative, the late-payment columns on mobile, anything dropped from the render.

### Manual test cases (draft, `docs/test-cases/ui/workshop-home.md`)

TC-WS-448-01 numbers equal payments page · -02 change vs last month up/down/none · -03 stage bar counts and colours · -04 today's appointments (Cairo midnight) · -05 late payments and WhatsApp reminder · -06 empty new workshop · -07 RTL/LTR chart readable, screen reader reads the alternative · -08 mobile 390 px layout · -09 search goes to orders · -10 sidebar Home entry and start page.

### Docs to update

SRS (FR-WS-10 status), `docs/decisions/448-workshop-home.md`, `docs/CONTEXT_MAP.md` row if a new feature folder pattern is listed, M10 brief table, OpenAPI/Postman, seed, `docs/backend` tutorial for the endpoint, `docs/frontend/README.md` feature list, test cases + screenshots README.

### Decisions I make now (build writes them in `docs/decisions/448-workshop-home.md`)

1. Home composes the ADR-438 services; no second copy of the money rules.
2. Route is `/home` (workshop start page); sign-in lands there.
3. Week starts Saturday (Cairo); "delivered this week" uses the stage event time.
4. The appointment tag (البروفة / القياس / تسليم) is derived from the order stage (fitting / measuring / ready), no new column.
5. The chart and stage bar stay feature components until a second screen needs them.
6. Search is a link to the orders list with `q`; no cross-entity search API (cheap to add later).

### Risks

- Timezone edges (month, week, today) — handled by the Clock port and Cairo-day helpers, tested at midnight edges.
- Numbers drifting from the payments page — prevented by reuse and a test comparing the two.
- Per-stage and appointment queries slow on big workshops — hundreds of orders a year; counts run in one query, index checked.
- Money visible to roles without the `money` permission once the team exists — RLS already decides; the screen must hide money cards on a 403/empty, noted for #442.

### Size and labels

Size M fits (about 25 files, one route, one screen, no migration unless an index is needed). `plan:sonnet` / `build:sonnet` stay. `node scripts/needs-interactive.mjs` on the files above: `no`. Labels unchanged (status stays `status:plan-review`).

## Deviations

- **Start page stayed `/dashboard` (superseded by ADR-503, now `/home`).** The plan said sign-in lands on `/home`. The placeholder dashboard holds the sign-out button, the phone-not-verified notice and the welcome tracker, and about thirty e2e steps depend on that URL; moving them is a separate, riskier change. `/home` is in the sidebar as the first entry and in the shared nav. Follow-up: make the landing page `/home` when the dashboard placeholder is retired.
- **Appointment tag comes from the appointment kind, not the stage** (decision 4 of the plan). `orders.next_appointment_kind` already exists (measuring, fitting, delivery), so deriving it from the stage would be less exact. The row colour still uses the order's stage token.
- **Late row remainder**: `oldestLateOrder` of `GET /order-payments/outstanding` gets `remainingPiastres` (the plan's "optional field"); it is required, not optional, because every late order has a remainder.
- **`daysLate` may be 0** in the home late rows: a delivered order with money left and no passed due date is late by the ADR-410 rule. The row says "Delivered, not paid".
- **Under "owed" there is no link** (the render has "of which late →"); the late card has "All payments" (the page came with #447). The render's Tools/Team entries are not built.
- **Seed data unchanged**: the #438 seed already has late payments and collected money; an appointment "today" cannot be a fixed seed row. The e2e and the screenshots cover it.
- **Extra reuse**: `NewOrderAction` (button + dialog) was extracted from `OrdersScreen` and is shared by the home; `StatTile` got an optional `hint`; the orders list reads `?q=` so the home search lands filtered. `StatTile` and the home title used `text-3xl`, which the token scale does not define, so they rendered at body size; they now use `text-2xl`.
- No DB test of seed numbers (no database in the build environment); `workshop-home.db.test.ts` checks the queries' shape and runs in CI with Supabase.
