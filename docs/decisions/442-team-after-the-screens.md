# ADR-442 · 2026-12-17 · Workshop team (roles) is built after the workshop screens, not before launch

## Context

#442 asked whether a workshop is shared by several accounts with roles before launch. Merna delegated the answer ("answer on my behalf; I decide after I see the overall look, I have no background yet"). It is a costly question only if the schema has to change: it does not. Every M10 table already carries `owner_id` and every policy goes through `private.workshop_can(owner_id, permission)` (ADR-410 point 4, #424), which today returns `owner_id = auth.uid()` and is the single place that learns about members.

## Decision

Build the team (#442, #451, #455) **last**, after the workshop screens and the exit check inputs are done, and **provisionally treat it as post-launch**: the beta can start with owner-only workshops. Merna can still pull it forward; nothing built now blocks that. The security audits of #430 and #436 already list what #442 must handle (payment ledger cascade on order delete, `voided_by` set-null vs the void guard, photo path owner folder vs workshop owner).

## Reason

The access function is the only place that changes, so deciding later costs one migration plus the screens, while building it first would delay every visible screen Merna wants to judge. Reversible: moving the issues back is a label change.

## Alternatives

Build roles now (delays screens, no data to validate the role matrix); drop the team (loses the ADR-410 matrix she may want).

**To fix with the team (found in the audit of #448, see [ADR-448](448-workshop-home.md)):** `GET /api/order-payments`, `/order-payments/summary`, `/order-payments/outstanding` and the price fields of orders (`pricePiastres`, `paidPiastres`) are readable with only the `orders` permission. The home endpoint already checks `money`; these must do the same before team members without `money` exist.
