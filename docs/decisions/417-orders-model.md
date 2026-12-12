# ADR-417 · 2026-12-12 · Orders: stages, money and client deletion

## Context

The workshop canvas shows orders (kanban, detail, payment) but the SRS had no orders. Issue #417 adds the first vertical slice.

## Decision

- Six stages stored as text with a check: `waiting_deposit`, `measuring`, `sewing`, `fitting`, `ready`, `delivered`. Any stage can follow any other.
- Money is integer piastres (`price_piastres`, `paid_piastres`); `paid <= price` is a database check and a service rule.
- A payment is an edit of `paid_piastres` for now. A payments history table is left for the payments milestone (#410).
- An order points at a client of the same owner (composite foreign key) with `ON DELETE RESTRICT`: deleting a client that has orders answers `CLIENT_HAS_ORDERS` (409).
- "Late" is derived on screen (due date passed and stage not delivered); it is not stored.

## Alternatives

- Cascade delete orders with the client: rejected, it would silently erase money records.
- Stage transition rules (forward only): rejected, a fitting often sends the garment back to sewing.
