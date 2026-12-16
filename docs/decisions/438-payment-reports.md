# ADR-438 · 2026-12-16 · Payment reports (list, period summary, outstanding by client)

**Context:** The payments page and the workshop home need what came in, what is owed and what is late (FR-WS-09, FR-WS-10, issue #438). The ledger is `order_payments` (ADR-430); the late rule is ADR-410 point 5.
**Decision:**

1. Three read-only routes under `/api/order-payments`: `GET /` (page, newest first), `GET /summary`, `GET /outstanding`. They are mounted before the `{id}` routes so `summary` and `outstanding` are never read as ids. No new table and no database function: queries run as the user through `withUser`, so RLS (`money` permission, ADR-410) decides what is visible.
2. Voided payments are excluded everywhere. "Collected" counts by `paid_on` (the Cairo day the money came in), not `created_at`.
3. Days are Cairo days. "Today" comes from the Clock port (`cairoDay(clock.now())`); a period is `from`..`to` inclusive; the default period is the first of the current Cairo month to today.
4. Payment status: `full` when this payment completes the price, else `deposit` for the first live payment of the order, else `partial` (computed from the sum of the earlier live payments of the same order, ordered by record time).
5. Late: remaining above 0 and (stage `delivered` or the due date is before today). Outstanding covers every order with a remainder. Days late is days since the due date, 0 when there is none or it has not passed (a delivered order with a future date).
6. The summary always returns six months, oldest first, today's month last; months without payments are 0. The method split is whole percents that add up to 100 by largest remainder (all 0 when nothing was collected).
7. The rows are summed in the service, not in SQL: the repository returns per-day-per-method sums and the open orders, so the memory and Postgres adapters share one implementation of every rule (testable without a database).
   **Reason:** one place for the rules means the unit and route tests prove what production does; a workshop's volume (hundreds of payments a year) makes the extra rows irrelevant.
   **Alternatives:** a SQL view or function per report (needs `private` functions closed to `authenticated`, duplicates the rules in two languages); a materialised monthly table (stale data and a trigger for no measured need).
