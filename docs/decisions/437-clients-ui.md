# ADR-437 · 2026-12-16 · Clients list and profile: lateness on the summary, order parts through slots

**Context:** #437 puts the clients list columns and filters and the five-tab profile on screen (FR-WS-02, FR-WS-03).

**Decision:**

- The client summary gets `overdue`: true when one of her orders has money late by the ADR-410 point 5 rule (remaining above 0 and the order is delivered or its due date, in Cairo, has passed). It is computed by the API so the list and the home screen agree; the balance pill takes the late colours from it.
- "Old measurements" keeps the existing 180-day limit (`MEASUREMENTS_STALE_DAYS`); the same constant colours the last-measured cell red, together with "never measured".
- The clients feature never imports the orders feature. The route builds the order parts of the profile with `clientOrderSlots(id)` and passes them as `slots`; stage colours and money text live in `entities/order`.
- Phone, area and tags are fields of the new-client and edit dialog; tags are one comma-separated text (Latin or Arabic comma, up to 5 of 30 characters). A refused phone (`CLIENT_PHONE_INVALID` or `CLIENT_PHONE_TAKEN`) shows under the phone field.
- On screens under 640 px the table becomes a list of cards.

**Reason:** one field added to the API; the rest is UI and is cheap to change later.
