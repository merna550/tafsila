# ADR-448 · 2026-12-18 · Workshop home: one composed endpoint, Saturday weeks, feature-local chart

**Context:** #448 builds the morning screen (FR-WS-10, board `Home`).

**Decision:**

1. `GET /api/workshop/home` composes `paymentSummary` and `outstandingByClient` (ADR-438) and adds only the counts that are missing (orders per stage, deliveries this week, clients, today's appointments). The money rules exist in one place, so the home and the payments page cannot disagree.
2. The route is `/home` (first entry of the workshop sidebar). The sign-in landing page stays `/dashboard` for now (see the plan's Deviations).
3. The week starts on Saturday (Cairo); "delivered this week" counts orders now delivered whose last move to delivered falls on or after that Saturday.
4. The appointment tag is the appointment kind (measuring, fitting, delivery).
5. The monthly chart and the stage bar are components of the feature (plain elements and tokens), with a text alternative and a hidden table; they move to `packages/ui` only when reports (#453/#454) need them.
6. Search is a link to the orders list with `?q=`; no cross-entity search API.

**Reason:** all six are cheap to change later; the first keeps one source of truth for money.
