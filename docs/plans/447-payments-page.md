## Plan (#447) - Payments page and payment history on the order (UI)

Size M, `plan:sonnet` / `build:sonnet` stay right. `node scripts/needs-interactive.mjs` returned `no`.
Matches the renders `Payments.desktop/mobile.png` and `RecordPayment.desktop.png` (look at them first; build with tokens, never the boards' hex values).

### Approach

New feature folder `apps/web/src/features/payments/` (screen, hooks, model), a route `/payments` inside the workshop shell, a sidebar entry, and an extension of the existing record-payment dialog and order account card. No API or schema change except one WhatsApp message kind (below). Data comes from the merged APIs: `GET /order-payments`, `/order-payments/summary`, `/order-payments/outstanding` (#438), `POST /orders/{id}/payments`, `GET /orders/{id}/payments`, `POST /order-payments/{id}/void` (#426).

### Files to create

- `apps/web/src/app/[locale]/(workshop)/payments/page.tsx` (copy the shape of `(workshop)/stock/page.tsx`) and `apps/web/src/app/[locale]/dev/workshop/payments/page.tsx` only if the other screens have a dev twin for screenshots (stock does).
- `features/payments/PaymentsScreen.tsx`, `index.ts`.
- `features/payments/components/`: `PeriodSwitch.tsx` (this month / 3 months / year), `PaymentCards.tsx` (collected, owed, late, method split bar), `MethodSplitBar.tsx`, `MovementsTable.tsx` (date, client, order, method, amount, status pill), `OutstandingTable.tsx` (per client, button opens the reminder dialog), `PaymentSearch.tsx`, `RecordPaymentFromPage.tsx` (order picker wrapper).
- `features/payments/hooks/`: `query-keys.ts`, `use-payment-summary.ts`, `use-payment-list.ts`, `use-outstanding.ts` (same pattern as `features/stock/hooks/use-stock.ts`: `apiRequest` + Zod schema from `@tafsila/schemas` + `keepPreviousData`).
- `features/payments/model/period.ts`: turns the switch into `from`/`to` Cairo days (same day rules as the summary API; no new date helper if `packages/utils` has one - check first).
- `features/orders/components/OrderPaymentHistory.tsx` + `use-order-payments.ts` (list) and `use-void-payment.ts` in `features/orders/hooks/`, plus `VoidPaymentDialog.tsx` (reason required).
- Tests next to each (listed below), `apps/web/e2e/payments.spec.ts`, `docs/test-cases/ui/447-payments-page.md`, screenshots folder.

### Files to change

- `apps/web/src/shared/layout/AppNav.tsx`: add key `"payments"` to `NavItem["key"]` and `{ key: "payments", href: "/payments" }` to `NAV_ITEMS`.
- `features/workshop-shell/nav.ts`: add `entry("payments")` to the `workshop` section (after `stock`, matching the board's "money" group if the shell already has such a section; otherwise a new section key `money` with its `workshopShell.sections.money` message) and `"/payments"` to `WORKSHOP_PATHS`; update `nav.test.ts`.
- `features/orders/components/RecordPaymentDialog.tsx`: extend (see Reuse) with quick amounts (all remaining / half / other), `received by`, the WhatsApp receipt checkbox and the "after saving: paid in full" hint; optional order picker mode when opened from the page. Keep its props backward compatible so the order page keeps working.
- `features/orders/components/OrderAccountCard.tsx` + `OrderDetailBody.tsx`: render `OrderPaymentHistory` under the card (method, date, amount, void button for the owner only, voided rows struck through with reason).
- `packages/schemas/src/order.ts`: add message kind `paymentReceipt`; `apps/web/src/shared/whatsapp/templates.ts` (ar + en receipt text); `whatsapp-send/model/target.ts` (`KIND_NEEDS.paymentReceipt = ["paid"]` or similar); `TargetValues`; regenerate `packages/api/openapi.json` and Postman with `pnpm api:openapi && pnpm api:postman` (SRS FR-WS-11).
- `apps/web/messages/ar.json` and `en.json`: `payments.*`, `nav.payments`, `orders.account.history.*`; copy follows `docs/design/copy.md` (Arabic first, "EGP" / "ج.م").

### Reuse (checked, not created)

- Table, Tabs, SegmentedControl, StatTile, Badge, Dialog, EmptyState, ErrorState from `@tafsila/ui` (period switch = SegmentedControl, cards = StatTile, status pills = Badge, tabs = Tabs). No custom pill or tab markup.
- `useMoney` from `@/entities/order` for all amounts; `parsePiastres` and `balanceOf` from `features/orders/model/order-view`.
- `RecordPaymentDialog` and `useRecordPayment` already exist (#426 slice): extended, not duplicated. Why not a second dialog: the board's dialog is the same one with more fields.
- `LatePaymentReminder` / `SendWhatsAppDialog` (`features/whatsapp-send`) for the outstanding-by-client reminder; the receipt is a new kind in the same dialog, not a new dialog.
- Search + loading pattern from `features/stock/StockScreen.tsx` (debounced search, `keepPreviousData`).
- Schemas `paymentSummarySchema`, `paymentPageSchema`, `outstandingResponseSchema`, `orderPaymentSchema`, `voidOrderPaymentInputSchema` already exist; nothing new to create. No new endpoint.

### Rules for the build

- Tokens only: `late-soft`/`late-ink` for late, `order-*` and `success` tokens for statuses, no hex, no arbitrary colours. Logical properties for RTL (`ms-`, `ps-`, `text-start`).
- Numbers on the cards come straight from the summary API for the chosen period (no recomputing in the client). The method bar uses `methodSplitPercent`.
- Voiding is shown to the owner only (hide the button for other roles; the API already enforces).
- After record or void, invalidate: payments list, summary, outstanding, the order, and the order's payment history.
- No hardcoded IPs or hosts in tests (use the Playwright `baseURL`, relative paths, and the helpers in `e2e/support/`).

### Test plan

- Unit: `period.test.ts` (this month on 2026-12-17 gives 2026-12-01..2026-12-17; 3 months gives 2026-10-01..; year gives 2026-01-01..), method-split bar widths add to 100 and handle all zeros, `MovementsTable` renders status pills per status and voided rows absent, `OutstandingTable` shows daysLate, `RecordPaymentDialog` ("all remaining" sets the balance, "half" rounds down to piastres, amount above balance is refused, hint appears when amount equals balance), `OrderPaymentHistory` (void button only for owner, voided row shows reason), `nav.test.ts` (payments entry present, `/payments` is a workshop path).
- Component tests with Testing Library in `payments-components.test.tsx`, both `ar` and `en` messages.
- E2E `apps/web/e2e/payments.spec.ts` (ar and en projects): sign up, create client + order with price, open `/payments`, record a half payment from the page, check cards (collected, owed) equal the summary shown, then record the rest and see "paid in full" on the order, then void the last payment with a reason on the order page and see cards, history and order balance return. Also: switch period and see the numbers change; search filters rows.
- Visual: screenshots ar and en, desktop and mobile, of `/payments` (with data, empty, outstanding tab), the record dialog, and the order history, saved in `docs/test-cases/ui/screenshots/447/` as `<name>.<ar|en>.<desktop|mobile>.png`, with `README.md` there listing every difference from the boards `Payments`, `Payments.mobile`, `RecordPayment` and why.
- Manual cases (docs/test-cases/ui/447-payments-page.md): TC-PAY-447-01 cards match period, -02 method bar, -03 record from page, -04 record from order, -05 all remaining / half / other, -06 receipt on WhatsApp opens message, -07 outstanding tab and reminder, -08 void with reason (owner), -09 void hidden for non-owner, -10 search, -11 RTL and mobile layout, -12 sidebar entry highlights on `/payments`.

### Docs to update

SRS (FR-WS-08, FR-WS-09, FR-WS-11 status), `docs/milestones/M10-workshop-management.md` (#447 built), `docs/test-cases/ui/447-payments-page.md`, openapi.json + Postman (the new message kind), `docs/CONTEXT_MAP.md` only if a row for payments is missing. Decision file: `docs/decisions/447-payments-screen.md` listing the decisions below.

### Decisions (cheap to reverse, decided here)

1. Receipt is a new WhatsApp message kind `paymentReceipt` (client-side template, like the other kinds), not a stored document.
2. "Late" tab filter is not added; the late card links to the outstanding tab.
3. Year = calendar year to date (matches the API default days).
4. Sidebar: one entry "Payments" in the money group; reports/tools entries are left to their issues.

### Risks

- Extending `RecordPaymentDialog` can break the order-page flow: keep props backward compatible and keep its existing tests green.
- Arabic digits and `EGP` formatting: always through `useMoney` and `Intl`, never string concatenation.
- Cairo-day boundaries near midnight: use the summary's returned `from`/`to`, do not recompute in the client for display.
- Mobile table: use the Table component's responsive mode / card rows as `Payments.mobile.png` shows.

No `needs:decision`. Status for Merna: `status:ready` is set by the delivery agent (size M, plan:sonnet).

### Deviations

- **Worktree.** Built in a separate git worktree because the main checkout was on another issue's branch; no effect on the result.
- **RLS migration (not in the plan).** `order_events_insert_message` (migration `20261217120000`) limits the `template` name of a `message` event to three kinds, so a recorded receipt would have been refused. Added `supabase/migrations/20261224130000_order_message_receipt.sql`, which recreates the policy with `paymentReceipt` added. Nothing else in the policy changed.
- **Receipt kind shows alone.** `kindOptions` offers `paymentReceipt` only on a receipt target (one that carries `receiptAmount`) and never on the other targets, so the existing dialogs keep their three chips. The receipt has its own `TargetValues` fields (`receiptAmount`, `receiptDate`, `receiptRemaining`) because "remaining" for a reminder means "absent when nothing is owed", while a receipt needs "0 EGP" too. The template `paymentReceipt` already existed in `shared/whatsapp/templates.ts` and the message files; only the kind in `ORDER_MESSAGE_KINDS` and the dialog wiring were new.
- **Receipt checkbox starts unchecked** (the board shows it checked): it opens a second dialog after saving, which most payments do not need; the choice is per dialog opening (decision 6 in the ADR).
- **Void button for everyone until the team exists.** No workshop role reaches the web app yet (ADR-442: team after the screens), so "owner only" is a `canVoid` prop of `OrderPaymentHistory` that the order page sets to true; the API still enforces. When roles arrive, the page passes the real permission.
- **Sidebar.** The shell had no money section, so the entry sits in a new `money` section (`workshopShell.sections.money`) as the plan allows. It is also in `NAV_ITEMS` and `WORKSHOP_PATHS`.
- **`useRecordPayment` changed shape** to take `{ orderId, payment }` per call, because the payments page picks the order inside the dialog; its one caller (`use-order-actions`) and a new `use-record-payment-action` (toast and error handling, shared by both pages) use it. Query keys of the payments page live under `PAYMENT_REPORTS_KEY` in `entities/order` so the orders feature can refresh them without importing the payments feature (no cycle).
- **Dialog props.** `RecordPaymentDialog` takes `orders` (one or many) instead of `balance`; it is used in two places, both updated. The order picker shows when there is more than one order or `withPicker` is set (the payments page).
- **Responsive table.** The shared `Table` only scrolls sideways, so `payments/components/ResponsiveTable.tsx` draws the same columns as cards under 640 px (the pattern `StockTable` uses).
- **Added** `formatCairoDay` to `shared/format` (a `YYYY-MM-DD` day to "17 December"), used by the table, the history and the receipt.
- **Late filter / outstanding search.** Search on the outstanding tab filters the loaded clients by name in the browser (the API has no `q` there).
