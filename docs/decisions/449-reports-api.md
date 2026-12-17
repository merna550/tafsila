# ADR-449 · 2026-12-17 · Reports API: numbered log, data regenerated on read

**Context:** #449 serves the data behind the client statement, the measurement card and the workshop income, and keeps a log of issued reports with numbers (FR-WS-12). The screens come with #454.

**Decision:**

- Number = Cairo year of the issue day, a slash and a sequence per workshop and year padded to three digits (`2026/001`; `2026/1000` above 999). The sequence comes from `workshop_report_counters` with one atomic `insert ... on conflict do update set last_no = last_no + 1 returning`, in the same transaction as the log insert, so parallel requests get different numbers and a failed insert leaves no gap. `unique (owner_id, year, seq)` backs it. The number is not stored as text: year and sequence are, and one function (`formatReportNumber`) writes it.
- The log is immutable (select and insert only, no update or delete grant); no delete route. `sent_via` is set when the report is issued (the screen passes `sentVia` in the create body); a later "sent" mark would need a new decision.
- `GET /api/reports/:id` regenerates the data from today's data; number, kind, client, period and `include` are the stored ones. Preview, issue and reopen all call one `buildReport` function, so they cannot differ.
- Period: Cairo days, `from <= to`, at most 366 days (also a database check). `measurement_card` ignores the period but stores it.
- Client statement lists orders created or paid inside the period, the live payments of the period (voided ones never appear) and totals; remaining = price minus all live payments to date, the same as the payments page. Income reuses `OrderPaymentReportRepository.collected` and the method split and month rules of #438 (`domain/payment-reports.ts`); `domain/reports.ts` adds only the statement, the income split over the period's months, and numbering.
- `include` is a strict object of booleans (`orders`, `payments`, `totals`, `notes`), default all on; an off part is returned as `null`.
- Permissions: `reports` for every report, plus `money` for the statement and the income, checked in the service through `private.workshop_can` (shared helper `adapters/supabase/workshop-can.ts`, now also used by stock and pricing); a missing one is 403 `FORBIDDEN`, before any read. Money tables are RLS-protected too. Another workshop's client is 404 `NOT_FOUND`, a report id of another workshop or an unknown one is 404 `REPORT_NOT_FOUND` (new code).
- `team_production` is not a kind yet (400); #442 and the team screens extend the enum and the database check.
- A deleted client keeps its logged reports (`client_id` is set to null by the composite foreign key); opening such a report answers 404 `NOT_FOUND`. A composite foreign key `(client_id, owner_id)` makes a cross-workshop client impossible in the database. The client-required rule for client kinds is an API rule (the schema), not a check, because of this `set null`.
- The workshop owner for numbering is the caller today, like every M10 repository; teams (#442) change `private.workshop_owner_ids`, not this code.

**Reason:** an atomic counter in the same transaction is the simplest numbering that cannot repeat or skip under parallel requests; regenerating from live data keeps one source of truth while the fixed number and period keep the log meaningful.
