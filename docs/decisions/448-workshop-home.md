# ADR-448 · 2026-12-18 · Workshop home: one composed endpoint, Saturday weeks, feature-local chart

**Context:** #448 builds the morning screen (FR-WS-10, board `Home`).

**Decision:**

1. `GET /api/workshop/home` composes `paymentSummary` and `outstandingByClient` (ADR-438) and adds only the counts that are missing (orders per stage, deliveries this week, clients, today's appointments). The money rules exist in one place, so the home and the payments page cannot disagree.
2. The route is `/home` (first entry of the workshop sidebar). Sign-in landing moved to `/home` in ADR-503 (it stayed `/dashboard` when this was built).
3. The week starts on Saturday (Cairo); "delivered this week" counts orders now delivered whose last move to delivered falls on or after that Saturday.
4. The appointment tag is the appointment kind (measuring, fitting, delivery).
5. The monthly chart and the stage bar are components of the feature (plain elements and tokens), with a text alternative and a hidden table; they move to `packages/ui` only when reports (#453/#454) need them.
6. Search is a link to the orders list with `?q=`; no cross-entity search API.

**Reason:** all six are cheap to change later; the first keeps one source of truth for money.

**Money permission (security audit of PR #491):** `GET /api/workshop/home` asks the repository whether the caller holds the workshop `money` permission (same check as stock and reports). Without it, `collected`, `owed`, `monthly` and `lateTop` are `null` (and the payment reports are never read); the counts and appointments stay. The screen hides the money cards, the chart and the late list in that case.

**Known gap, to fix with #442 (team):** `GET /api/order-payments`, `/order-payments/summary` and `/order-payments/outstanding`, and `pricePiastres` and `paidPiastres` on orders, have no `money` check either: orders RLS asks only for `orders`, so a team member without `money` can still read amounts there. #442 must add the permission to those routes and hide the price fields.
