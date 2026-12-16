# Plan #446 · Pricing API: cost build-up, margin, templates and price history

Plan comment: [issue #446](https://github.com/merna550/tafsila/issues/446) (same text as below).

**Approach.** Pure pricing function in `packages/utils` + `order_quotes`/`price_templates` tables + routes. Money rules: integer piastres, rounding explicit.

**Files**

- `packages/utils/src/price-quote.ts` (+ property tests): `priceQuote(lines, hourlyRate, overheadPercent, margin)`: line total = round(quantity × unit) in piastres (quantity in tenth-units where metres/hours are decimals — define as integer milli-units to avoid floats), `overhead` line = overheadPercent of the sum of other lines, cost = Σ lines, suggested = round(cost × (1 + margin/100)), `roundToNearest50Egp(suggested)` = multiple of 5000 piastres. Example from the board: cost 4,350 EGP, margin 80% → 7,830 EGP suggested (rounding offered: 7,850).
- `supabase/migrations/<ts>_order_quotes.sql`: `order_quotes` (unique per order), `price_templates` (name, lines jsonb checked by schema), RLS via `workshop_owner_ids('money')`; `quote.lines` stored as jsonb validated by Zod at the API (DB check on jsonb array type only).
- API: `GET/PUT /api/orders/:id/quote` (GET returns saved quote or a **prefill**: fabric metres from the linked version's saved fabric calc `services/get-fabric-calc.ts`, unit costs from stock items (#432, match by main fabric name if saved, else blank), hourly rate/overhead from `workshop_profiles` (#431)), `POST …/quote/apply` (sets order price through the order service with the same rule as create/patch: paid ≤ price else `ORDER_PRICE_BELOW_PAID` — new code 422 — and writes an `order_events` row `price` (extend kind check)), `GET/POST/DELETE /api/price-templates`, `GET /api/orders/:id/similar-prices` (same `garment` type, last 12 months, price/margin/month), `GET /api/price-templates`-adjacent loss list: `GET /api/orders/loss-list` (delivered orders with margin < 15%; route order before `/{id}`).
- Services/ports/adapters/routes per the #428 pattern; schemas `packages/schemas/src/order-quote.ts`.
- OpenAPI, Postman, path-list test, seed (quote for the Kaftan; template), tutorial, SRS FR-WS-23/24, ADR-446, TCs.

**Reuse.** #428/#430 layering; stock items (#432) and workshop settings (#431) as prefill sources; fabric calc service; order service price rule (extend `assertPaidWithinPrice`, do not duplicate); money formatting helpers in `packages/utils`. Created: `priceQuote` (nothing similar in utils, checked by code search).
**Decisions (ADR-446).** Quantities stored as integers in milli-units; margin integer percent 0–500; rounding to 50 EGP is a client option (`rounding: none|50`), final price is whatever the workshop enters. Margin of a delivered order = (price − cost) / price? **No**: use markup-consistent definition margin = (final − cost) / cost to match the board (4,350 → 7,830 is +80% markup); loss list uses (final − cost)/cost < 15%. State this in the OpenAPI description.
**Tests.** Property: monotonic in margin, total = Σ lines, non-negative, rounding multiple of 5000; example 4,350 EGP@80% = 7,830 EGP; apply below paid → 422; events logged; other owner 404; loss list thresholds. TC-PRC-446-*.
**Risks.** Float creep (all integer math, tested). Prefill from stock matching is best effort. Size M, build:sonnet, needs-interactive no.

## Deviations

- No new error code `ORDER_PRICE_BELOW_PAID`: applying a price below what was paid reuses `ORDER_PAID_TOO_HIGH` (422), by exporting the existing `assertPaidWithinPrice` from `services/orders.ts`. Same rule as create and patch, one code, one message (extends, does not duplicate).
- The `price` order event is written by the database trigger `log_order_event` (extended to `update of stage, price_piastres`), not by the apply service, so a plain `PATCH /orders/{id}` price edit is logged too and the history cannot miss a change. The in-memory repository mirrors it.
- `cost_piastres` and `overhead_percent` are columns of `order_quotes` (the plan listed only suggested and final): the loss list and similar prices need the cost without parsing jsonb.
- `rounding` is only a save-time option (`none` default, `50` takes the rounded suggestion as the final price); the response always carries `roundedPiastres` so the client can offer it.
- Quote prefill uses `fabric` stock items matched by the order's `fabricNote` and `lining` items by `liningNote`; nothing matches without a note (best effort, as planned). The default prefilled margin is 50% (ADR-446).
- The API refuses callers without the `money` permission with `FORBIDDEN` (403) through `QuoteRepository.canSeeMoney`, in addition to RLS, so a team member without it gets a clear answer instead of a 500.
