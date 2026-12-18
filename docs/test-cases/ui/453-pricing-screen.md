# Test cases — Pricing screen

| Field        | Value                   |
| ------------ | ----------------------- |
| Issue        | #453                    |
| SRS          | FR-WS-23, FR-WS-24      |
| Area         | ui                      |
| Last updated | 2026-12-18 (by this PR) |

## Test data

An order with a saved or prefilled quote (seeded workshop data, `docs/backend/seed-data.md`). The e2e spec mocks the API on `/dev/workshop/orders/<id>/pricing` so it needs no sign-in.

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID            | Title                           | Priority | Preconditions                   | Steps                                                              | Expected result                                                                                       | Automated by                                                    | dev | staging |
| ------------- | ------------------------------- | -------- | ------------------------------- | ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- | --- | ------- |
| TC-PRC-453-01 | Open pricing from the order     | High     | An order with a fabric calc     | 1. Open the order page. 2. Press "Pricing".                        | The cost lines are prefilled; "metres from the fabric calculator" shows when the order has a design.  | `components/pricing-components.test.tsx`, manual                | ⬜  | ⬜      |
| TC-PRC-453-02 | Slider and keyboard             | High     | Cost 4,350 EGP                  | Focus the slider; press the arrows; type a margin in the box.      | Suggested price and profit change by `priceQuote` (80% gives 7,830); steps of 5; 0 gives no profit.   | `e2e/pricing.spec.ts`, `model/pricing-draft.test.ts`            | ⬜  | ⬜      |
| TC-PRC-453-03 | Round to 50, then set the price | High     | —                               | Press "Round to 50", then "Set the price on the order".            | The quote is saved with rounding 50 and applied; the order shows the price; the history has an event. | `e2e/pricing.spec.ts`                                           | ⬜  | ⬜      |
| TC-PRC-453-04 | Price below what was paid       | High     | Order with a larger payment     | Press "Set the price on the order".                                | The API's message shows; the screen and the old price stay.                                           | `e2e/pricing.spec.ts`                                           | ⬜  | ⬜      |
| TC-PRC-453-05 | Save as template and reuse      | Medium   | —                               | Press "Save as template" with and without a name; open the picker. | An empty name shows an error; the template appears in the picker and applies its lines and margin.    | `e2e/pricing.spec.ts`                                           | ⬜  | ⬜      |
| TC-PRC-453-06 | Similar pieces and loss warning | Medium   | With and without earlier orders | Open the screen.                                                   | The list and the red card show with data; an empty note shows without.                                | `e2e/pricing.spec.ts`, `components/pricing-components.test.tsx` | ⬜  | ⬜      |
| TC-PRC-453-07 | Arabic RTL and phone width      | Medium   | —                               | View in Arabic at 390 px and in English.                           | Layout mirrors; cost card first then margin card on a phone; money in the page language.              | `docs/test-cases/ui/screenshots/453`                            | ⬜  | ⬜      |
| TC-PRC-453-08 | No `money` permission           | High     | A team member without `money`   | Open the screen.                                                   | The shared error state shows, no form.                                                                | `e2e/pricing.spec.ts`                                           | ⬜  | ⬜      |
