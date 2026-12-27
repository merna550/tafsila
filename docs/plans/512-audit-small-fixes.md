# Plan: five small broken interactions from the UI audit (#512)

**Plan:** exact files are named in the scope (from the audit). Item 5: look at `specOptions` / `spec-rules` in packages/schemas or engine-facing validation (the same place that already disables other incompatible pairs) and add the lining+closure(buttons) and lining+full-circle-skirt rules with a reason key shown by the option picker; add messages ar/en and tests. Items 1-4 are local UI changes with unit tests. Keep each fix in its own commit.

## Deviations

- Item 5: the rule also refuses lining with a skirt slit, the third known `LINING_TARGET_MISSING` trigger listed in `arb-design-spec.ts` (#229); one reason text covers all three. `normalizeSpec` resolves it by turning lining off. The rule lives in `packages/engine/src/spec-rules/refusals.ts` (the picker's single list); no geometry changed.
- Item 2: the duplicate and empty checks are one pure helper `specialtyProblem` in the profile model, so they are unit-testable without a DOM library.
