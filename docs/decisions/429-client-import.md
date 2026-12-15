# 429: Client import API

Date: 2026-12-15 · Issue: #429 · SRS: FR-WS-04

- One endpoint, `POST /api/clients/import`, with a `dryRun` flag instead of loading every client in the browser to find duplicates. The server stays the only judge of phone rules and plan limits.
- Phone is required on import (the duplicate check needs it); a row without a usable number is reported `invalid_phone`.
- Per-row statuses: `new` (dry run), `created`, `phone_taken`, `duplicate_in_file`, `invalid_phone`.
- The write is one `insert ... on conflict do nothing`, so a number added in another tab between dry run and import is skipped, not an error.
- The plan limit is all-or-nothing: a real run that would pass it answers 409 `CLIENT_LIMIT_REACHED` with `details.maxClients/current/requested` and creates nothing; the dry run answers 200 with `remaining`. Single `POST /api/clients` keeps 403 `FORBIDDEN`; aligning it is a follow-up.
- CSV columns are found by English or Arabic header, else by position (column 1 name, 2 phone). The board's "Excel" tab is labelled CSV (ADR-410: no `.xlsx`).
