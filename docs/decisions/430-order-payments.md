# ADR-430 · 2026-12-16 · Order payments ledger

**Context:** Each payment a client makes must be a record (amount, method, date, receiver) so the workshop sees its history and prints statements (FR-WS-08, FR-ORD-04, issue #430). ADR-417 left `orders.paid_piastres` as a bare total. Tafsila records money, it never moves it (ADR-410 point 5).
**Decision:**

1. `order_payments` is append-only: users read and insert (permission `money`), nobody deletes, and the only update is a void (`voided_at`, `void_reason`, `voided_by`) done through a column grant, an update policy and a guard trigger that stamps the time and caller and refuses a second void. Deleting an order still removes its payments with it (foreign key cascade), as it did before.
2. `orders.paid_piastres` is the sum of the live (not voided) payments, written only by the `sync_order_paid` trigger in the same transaction. The trigger locks the order row first, so parallel payments queue up and the second one that would pass the price fails with `ORDER_PAID_TOO_HIGH` (SQLSTATE 23514). A trigger (`guard_order_paid`) refuses any other write of the column.
3. The deposit of `POST /api/orders` becomes the order's first payment (method `cash`, note `deposit`, receiver = account name). An order that already had a paid amount gets one payment `other` / `opening balance`, dated the order's creation day.
4. `paid_on` defaults to today in Cairo and may not be in the future (checked in the service, `PAYMENT_DATE_IN_FUTURE`). `received_by` is free text defaulting to the account name; team members come with #442.
5. Voided payments stay in the list with their reason. Voiding frees the amount for a new payment.
6. `PATCH /api/orders/{id}` no longer takes `paidPiastres`: 422 `PAID_FIELD_MOVED`. Lowering the price below what was paid is still `ORDER_PAID_TOO_HIGH`.
7. Each write adds an `order_events` row (`payment`, `payment_void`) from a trigger on `order_payments`; the data holds the payment id, the amount and the method or reason.
   **Reason:** a derived total in the database cannot drift from the ledger, and a row lock is the simplest way to make parallel payments safe without a retry loop.
   **Alternatives:** a `security definer` void function (the repo keeps `private` functions closed to users); letting the API compute the sum (races under parallel requests); allowing deletes (loses the audit trail).
