## Plan: pricing screen `/orders/[id]/pricing` (#453)

Board: `docs/design/workshop-canvas/renders/Pricing.desktop.png` / `.mobile.png` (a proposal kept by ADR-410, not Merna's own design). API: #446 (ADR-446). Order screens: #433.

### Approach

A web-only feature `apps/web/src/features/pricing/`, composed by a new route, same shape as `features/fitting` (route file only fetches the id; the orders feature never imports pricing, a `PricingLink` element is handed to it, like `FittingLink`).

1. `GET /orders/{id}/quote` loads the quote (prefilled from the fabric calculation and stock when `saved: false`). Lines, margin, overhead% and rounding live in a local draft (`use-pricing-draft`).
2. Every change is priced on the client with the **same pure function** the API uses: `priceQuote` from `@tafsila/utils` (acceptance: the slider updates suggested price and profit "like the pure function"). Hourly rate is not in the quote response, so the labour unit cost always comes from the loaded quote's lines (`unitPiastres` is already resolved by the API); the draft sends labour lines with their explicit unit cost. No money maths is written in the web app; display only.
3. Save = `PUT /orders/{id}/quote` (lines, `marginPercent`, `overheadPercent`, `rounding`, optional `finalPiastres`). "Set the price on the order" = save, then `POST /orders/{id}/quote/apply`; refusal `ORDER_PAID_TOO_HIGH` shows the existing error-code text (no new code). On success invalidate `orderKeys` (detail, list, events) and toast.
4. "Similar pieces you priced" = `GET /orders/{id}/similar-prices` (price, markup or "no quote", Cairo month formatted with `Intl` in the page language).
5. Loss warning card = `GET /orders/loss-list`, shows the worst item of the same garment type is NOT available (list has no garment type), so the card shows the most recent loss-list entry (title, price, cost, markup) with the board's text; hidden when the list is empty. The card links to nothing new.
6. "Save as template" = small dialog (name, garment type prefilled from the order) -> `POST /price-templates`. A template picker ("start from a template", `GET /price-templates`, applies lines and margin to the draft) is included because the endpoint exists and the board's flow needs it; delete is out of scope.
7. Entries: a "Pricing" button on the order page (next to Fitting, via `PricingLink`), and a "price it from cost" link under the price field in `OrderFormDialog` (edit mode only, since it needs an order id). "Metres from the fabric calculator" links to `/designs/{order.designId}/pattern` when the order has a linked design, else the link is not shown. "Hourly rate and overhead come from settings" links to `/profile`.
8. Permission: the whole screen needs the `money` permission; a 403 shows the shared error state (`ErrorState`), not a broken form.

Layout: desktop two columns (cost card; right column = dark margin card, similar prices, loss warning), mobile one column in the render's order (margin card first). Page header with two buttons (save as template, set the price on the order).

### Reuse (checked, nothing duplicated)

- Money maths: `priceQuote`, `roundToNearest50Egp`, `PRICE_LINE_KINDS` in `packages/utils/src/price-quote.ts` (used as is; no copy in the web app).
- Schemas/types: `orderQuoteSchema`, `saveOrderQuoteInputSchema`, `priceTemplateListSchema`, `similarPriceListSchema`, `lossOrderListSchema`, `LOSS_MARGIN_PERCENT` from `@tafsila/schemas` (no new schema).
- Money text: `useMoney`/`formatPounds` in `apps/web/src/entities/order/money.ts`.
- Piastre/pound input parsing: checked `features/orders/model/order-form.schema.ts` and `features/stock/model/stock-forms.ts`; will reuse their pound-to-piastre helper (code-search to confirm the exact export at build time; if it is private to orders, move it to `entities/order/money.ts` and import from both, not copy).
- Data hooks: pattern of `features/orders/hooks/use-order-events.ts` (`apiRequest` + schema + query key) and `use-order-mutations.ts` for the invalidations; `orderKeys` from `features/orders/hooks/query-keys.ts` for invalidation only.
- UI: `Card`, `Button`, `Input`, `FormField`, `Dialog`, `Select`, `PageHeader`, `Breadcrumb`, `Badge`, `Skeleton`, `ErrorState`, `EmptyState`, `Toast` from `@tafsila/ui`; shell `WorkshopShell` for the dev route; `Link` from `@/shared/i18n`.
- Create: **margin slider** (`PricingMarginSlider`, native `input type="range"` styled with tokens, `aria-valuetext`, keyboard steps of 5). Checked `packages/ui/src` and the web app: no slider exists (the only `range` input is in the projector toolbar, which is projector-specific and not styled as a shared control), so a local component is right; it is kept inside the feature, not promoted to `packages/ui` until a second screen needs it.
- Create: `PricingLink` (mirrors `FittingLink`; a different route and label, same tiny shape).
- Not created: no new endpoint, table, schema or migration.

### Files

Create (all under `apps/web/src/features/pricing/` unless noted):

- `PricingScreen.tsx`, `PricingBody.tsx`, `PricingLink.tsx`, `index.ts`
- `components/CostLinesCard.tsx`, `CostLineRow.tsx`, `MarginCard.tsx`, `MarginSlider.tsx`, `SimilarPricesCard.tsx`, `LossWarningCard.tsx`, `SaveTemplateDialog.tsx`, `TemplatePicker.tsx`
- `hooks/query-keys.ts`, `use-order-quote.ts`, `use-quote-actions.ts` (save, apply, template create), `use-similar-prices.ts`, `use-loss-list.ts`, `use-price-templates.ts`, `use-pricing-draft.ts`
- `model/pricing-draft.ts` (draft <-> API input, line add/remove, quantity text <-> milli), + tests
- `apps/web/src/app/[locale]/(workshop)/orders/[id]/pricing/page.tsx`; `apps/web/src/app/[locale]/dev/workshop/orders/[id]/pricing/page.tsx` (dev-only 404 in production, as fitting)
- `apps/web/e2e/pricing.spec.ts`
- `docs/test-cases/ui/453-pricing-screen.md`, `docs/test-cases/ui/screenshots/453/` (+ README)

Change: `apps/web/messages/ar.json`, `en.json` (new `pricing` namespace; copy per `docs/design/copy.md`, Arabic first), `features/orders/OrderDetailScreen.tsx` + `OrderDetailBody.tsx` (slot for the pricing link), `OrderFormDialog.tsx` (small link), `apps/web/src/app/[locale]/(workshop)/orders/[id]/page.tsx` and its dev twin (pass `PricingLink`), `docs/SRS.md` (FR-WS-23/24: note the screen), `docs/CONTEXT_MAP.md` (pricing row), `docs/design/workshop-canvas/README.md` only if the "built" list there needs the board marked.

### Data / API / schema

None. Uses #446 routes only: `GET|PUT /orders/{id}/quote`, `POST /orders/{id}/quote/apply`, `GET /orders/{id}/similar-prices`, `GET /orders/loss-list`, `GET|POST /price-templates`. OpenAPI/Postman unchanged.

### Design rules (required)

- **Tokens only.** No hex, no raw px colours; the dark card uses the workshop theme's ink/surface tokens (#407), not the board's `#1C1F33`. `pnpm tokens:check` and the ESLint rules must pass. Logical properties only (RTL), digits Western in Arabic per copy rules.
- Slider direction follows the page (it fills from the inline start); `dir` is not hard-coded.
- Arabic and English strings both added; money always through `useMoney`; no hard-coded "EGP".

### Test plan

Unit (vitest):

- `pricing-draft`: draft -> `SaveOrderQuoteInput` (lines keep `unitPiastres`, quantity "4" -> 4000 milli, "3.5" -> 3500, "" -> error), add/remove line, a labour line kept at its resolved unit cost.
- Slider/margin: cost 435000 piastres: margin 80 -> suggested 783000, profit 348000, rounded 785000 (equals `priceQuote(...)` output, asserted by calling it); margin 0 -> profit 0; margin 500 max; keyboard step 5 clamps at 0 and 500.
- Components (testing-library, ar and en): cost card total equals sum of lines; "from the fabric calculator" link shown only with `designId`; loss card hidden when the list is empty, shown with 3,000 price / 2,800 cost -> markup 7%; similar list empty state; save-as-template dialog requires a name.
- `ORDER_PAID_TOO_HIGH` on apply shows the message, price unchanged.
  Property: draft line edit -> displayed total always equals `priceQuote(...).costPiastres` for random lines (fast-check, 100 runs); suggested never decreases when the margin increases.
  E2E (`pricing.spec.ts`, real API + seed, same setup as `orders-details.spec.ts`):

1. Open order page, click Pricing, see the prefilled cost lines; move the slider with the keyboard, suggested price and profit change; click "round to 50", then "Set the price on the order"; back on the order page the price is the new one and the history has a price event.
2. Apply with a price below what was paid shows the refusal and keeps the old price.
3. Save as template, reload the screen, the template appears in the picker and applies its lines.
4. Loss warning shows for a seeded delivered low-margin order; similar prices list shows the seeded earlier order of the same garment type.
5. A user without the `money` permission gets the error state.
   Visual: Playwright screenshots (below); component snapshots follow the repo's existing docker flow (`scripts/ui-snapshots-docker.mjs`) only if the existing orders components have them.

### Screenshots (required)

`docs/test-cases/ui/screenshots/453/` with files `<view>.<ar|en>.<desktop|mobile>.png` (desktop 1280, mobile 390) for: `page` (full screen with a saved quote, similar prices and the loss card), `empty` (no similar orders, no loss), `refused` (apply refused, desktop is enough), `no-link` (order without a design: calculator link hidden). Taken against the dev route with the API mocked in the script (as #445). Plus `README.md` in the same folder: what each view is, how they were taken, and a "differences from the render" list (Pricing is a proposal; hourly rate shown from settings text only; the sidebar is the shell's current one; dev badges hidden), written the way `screenshots/445/README.md` does. All four languages/sizes of `page` are mandatory; the build looks at each image before committing.

### Manual test cases (draft, `docs/test-cases/ui/453-pricing-screen.md`)

- TC-PRC-453-01 open pricing from the order page; lines prefilled from the fabric calculation.
- TC-PRC-453-02 slider and keyboard change suggested price and profit; matches the 80% example (4,350 -> 7,830).
- TC-PRC-453-03 round to 50 then set price; order shows it; history logs it.
- TC-PRC-453-04 price below paid is refused.
- TC-PRC-453-05 save as template and reuse it.
- TC-PRC-453-06 similar pieces and loss warning, with and without data.
- TC-PRC-453-07 Arabic RTL and English LTR, phone width, no horizontal scroll.
- TC-PRC-453-08 user without the `money` permission.

### Docs to update

SRS (FR-WS-23/24 mention the screen), CONTEXT_MAP row, test cases file above, screenshots README, `docs/frontend/README.md` only if the slider pattern is worth a line, learning log as the workflow asks. Decision file `docs/decisions/453-pricing-screen.md` with the decisions below.

### Decisions made here (not costly, reversible; build writes the file)

1. The margin slider covers 0 to 200% in steps of 5 (API allows 0 to 500; a number box beside it accepts up to 500). Starting value is the quote's saved margin, or 50 for a prefill (ADR-446).
2. "Hourly rate and overhead come from settings" is text plus a link to `/profile`; overhead% can still be overridden per quote only through the API, not in this screen (keeps the board).
3. The loss card shows the latest loss-list entry because the list has no garment type; it is information only.
4. Slider stays local to the feature (no shared component yet).

### Risks

- No `money` permission or an old order without a quote: handled (error state, prefill).
- Float drift: avoided, all maths is `priceQuote` (integers); only the display divides by 100.
- A stale draft after another tab saves: last save wins (ADR-446); the screen refetches on focus and after save.
- Dark card contrast in both languages: uses theme tokens that already pass `design-tokens-contrast`.
- The board is a proposal: build follows its structure but any difference is listed in the screenshots README for Merna.

### Size and labels

Size M is right (about 25 files, no backend). `build:sonnet` stays. `needs-interactive.mjs` on the file list: `no`. No `needs:decision`. Per the procedure this is `plan:sonnet`, size M, so the label should be `status:ready`; the issue currently has `status:plan-review` and I did not change labels as asked.

## Deviations

- **Mocked API in e2e instead of the real API and seed.** `pricing.spec.ts` mocks the API on the dev route (like #445): it needs no sign-in or seeded costs and covers every flow; the real quote, apply and template paths are covered by the API integration tests of #446. The "user without the money permission" case mocks the 403.
- **Mobile order follows the render:** the render shows the cost card first and the margin card after it (the plan said margin first), so the grid keeps the DOM order.
- **Pound/piastre parsing moved to `entities/order/money.ts`** (`parsePiastres`, `piastresToInput`), imported by orders and pricing, with their tests (the plan said to move it if private to orders; it was).
- **One data-hooks file** `use-pricing-data.ts` (quote, similar prices, loss list, templates) and one `use-pricing-actions.ts` instead of four small hook files; `PricingHeader` added; `CostLinesCard` has no separate `MarginSlider` file dependency on shared UI (the slider is local, as planned).
- **Dev-only fast-check dependency** added to `apps/web` for the property test (already in the repo's tech cards).
- **Entry points:** the orders page gets one `pricing` prop with the button and the form link (always shown), kept separate from `fitting` which shows only at the fitting stage.
- **Slider fill colour:** a native range input styled with `accent-accent` (token only); it fills from the inline start by the browser, so no extra code is needed for RTL.
