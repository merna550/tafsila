# Test cases — UI fidelity, payment and stock dialogs and pricing

| Field        | Value                         |
| ------------ | ----------------------------- |
| Issue        | #591 (part C)                 |
| SRS          | FR-WS-05                      |
| Area         | ui                            |
| Last updated | 2026-12-31 (by the #591 PR C) |

## Cases

| ID            | Title                     | Priority | Preconditions           | Steps                              | Expected result                                                                        | Automated by                        | dev | staging |
| ------------- | ------------------------- | -------- | ----------------------- | ---------------------------------- | -------------------------------------------------------------------------------------- | ----------------------------------- | --- | ------- |
| TC-UI-591C-01 | Payment dialog look       | Medium   | An order with a balance | Open the order, tap record payment | Subtitle shows the remaining amount, big amount card, three full-width quick choices   | `order-payment-components.test.tsx` | ⬜  | ⬜      |
| TC-UI-591C-02 | Payment confirm shows sum | Medium   | Same                    | Pick "half"                        | The confirm button reads "Record {half}"                                               | manual only                         | ⬜  | ⬜      |
| TC-UI-591C-03 | Use stock from an order   | Medium   | Order with stock        | Tap use from stock                 | Dashed order card, item picker, quantity placeholder, footer buttons                   | `order-stock-picker.spec.ts`        | ⬜  | ⬜      |
| TC-UI-591C-04 | Pricing screen            | Medium   | Order with a quote      | Open pricing                       | Table with column heads, price card with actions, summary row, 390 px stacks the cells | `pricing-components.test.tsx`       | ⬜  | ⬜      |
