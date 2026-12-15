# ADR-425 · 2026-12-15 · Client phone, area and tags, summary and filters

**Context:** The workshop clients list (FR-WS-01, FR-WS-02) needs a phone to call or message, an area and tags to group, and a summary with orders and money (issue #425).
**Decision:**

1. A client phone is accepted as an Egyptian mobile (any common form) or an international `+`/`00` number, and stored as E.164. Egyptian landlines and bare local numbers are refused.
2. The phone is unique per workshop only (`clients_owner_phone_key`); the same number may exist in two workshops.
3. Errors are `CLIENT_PHONE_INVALID` (422) and `CLIENT_PHONE_TAKEN` (409). The OTP `PHONE_INVALID` (400) is Egyptian-only and stays separate.
4. Search matches the phone from 4 digits (Arabic digits converted, one leading 0 dropped); shorter text searches names only.
5. Balance is the sum of price minus paid over all the client's orders, delivered ones included.
6. Each tag is 1-30 characters (Zod); the database enforces the count (5), no empty tag and a total length of 150.
7. The summary reuses `lastMeasurementAt` instead of a new `lastMeasuredAt`.
   **Reason:** One normalised number makes search, links (#426) and uniqueness reliable; a database check cannot loop over tags without a helper function that `authenticated` would need to execute.
   **Alternatives:** unique across all workshops (leaks that a number exists elsewhere); a second `PHONE_INVALID` code (wrong status and rule for this field).
