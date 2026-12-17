# ADR-456 · 2026-12-17 · All workshop features stay free until the beta; pricing is decided with real usage

## Context

#456 (exit check) and the M10 brief ask which workshop features are paid and on which plan. Merna delegated the answer and will decide after seeing the whole product. ADR-410 already says all workshop features are free during the M10 build; ADR-022 keeps the project on free tiers until the beta (M8).

## Decision

No workshop feature is gated by a plan yet. The data model needs no plan field for this: gating, when decided, is a check in the service layer and a flag in the UI, not a schema change. The question is moved to after the first beta week, when storage, request volume and the features workshops actually use are known. Until then no code or copy mentions workshop prices.

## Reason

Cheap to reverse and impossible to answer well without usage data; any paid tier also needs a payment method, which ADR-022 forbids before the beta.

## Alternatives

Pick a split now (a guess that would shape copy and screens); gate by storage only (needs usage numbers first).
