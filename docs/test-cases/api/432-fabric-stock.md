# Test cases - Fabric stock API

| Field        | Value                       |
| ------------ | --------------------------- |
| Issue        | #432                        |
| SRS          | FR-WS-25                    |
| Area         | api                         |
| Last updated | 2026-12-16 (by PR for #432) |

## Test data

Seed accounts from `supabase/seed.sql` (see `docs/backend/seed-data.md`): `pro@tafsila.test` holds black crepe (1800 cm), satin lining (300 cm, low at 500) and zips (40 pieces); `hobby@tafsila.test` holds nothing.

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID            | Title                                     | Priority | Preconditions      | Steps                                                                                    | Expected result                                                              | Automated by                                        | dev | staging |
| ------------- | ----------------------------------------- | -------- | ------------------ | ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | --------------------------------------------------- | --- | ------- |
| TC-STK-432-01 | Purchase, use and adjust                  | High     | `pro@`             | POST /stock, then a purchase of 3000, a use of 500, an adjust of -100 with a note        | Quantity 2400; three movements, the use stored as -500                       | `routes/stock.test.ts`, `workshop-stock.test.sql`   | ⬜  | ⬜      |
| TC-STK-432-02 | Using more than held                      | High     | item with 100      | POST a use of 101                                                                        | 409 `STOCK_NOT_ENOUGH`; quantity stays 100; two parallel uses: only one fits | `routes/stock.test.ts`, `stock.db.test.ts`          | ⬜  | ⬜      |
| TC-STK-432-03 | Low items and stock value                 | High     | `pro@` seed        | GET /stock/summary                                                                       | count 3, low item "Satin lining", value 239500                               | `routes/stock.test.ts` (same maths on its own data) | ⬜  | ⬜      |
| TC-STK-432-04 | Another workshop's item or order          | High     | `hobby@` token     | PATCH, DELETE, movements and history of a pro item; a use naming a pro order             | 404 on all; pgTAP: foreign key refuses another owner's item and order        | `routes/stock.test.ts`, `workshop-stock.test.sql`   | ⬜  | ⬜      |
| TC-STK-432-05 | Delete versus archive                     | Medium   | item with movement | DELETE it; PATCH `archived: true`; list with and without `archived=true`; add a movement | 409 `STOCK_ITEM_HAS_MOVEMENTS`; hidden from the list; movement 409 archived  | `routes/stock.test.ts`                              | ⬜  | ⬜      |
| TC-STK-432-06 | Movements cannot change                   | High     | local Supabase     | `update` or `delete` a movement, set a quantity directly, as a user                      | Permission denied                                                            | `workshop-stock.test.sql`                           | ⬜  | ⬜      |
| TC-STK-432-07 | Deleting an order keeps the stock history | Medium   | local Supabase     | Delete an order that has a use                                                           | The movement stays with `order_id` null                                      | `workshop-stock.test.sql`                           | ⬜  | ⬜      |

## Manual run log

| Date | Env | Tester | Result | Notes |
| ---- | --- | ------ | ------ | ----- |
