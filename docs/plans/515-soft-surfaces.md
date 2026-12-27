# Plan: #515 Soft surfaces

The approved plan is the comment on the issue: https://github.com/merna550/tafsila/issues/515#issuecomment-8120391244 (size M; tokens, shared components in `packages/ui`, a bounded sweep of `apps/web` containers, renewed visual snapshots).

## Deviations

- Hover lift is `-translate-y-0.5` (2px): the lint rule bans arbitrary values and the scale has no 3px step.
- Press feedback is `active:scale-95` (arbitrary `scale-[0.97]` is banned).
- Soft status fills are shared (not themed) like the order stage fills, so the workshop theme needs no duplicates.
- The `EmptySelect` story renders the new `SelectEmpty` block directly (a closed select looks the same as before); `SelectEmpty` is exported so it is unit-testable without a DOM.
- Only the order form's design select passes `emptyLabel`; no select with a stock-fed list exists yet in the web app (lining and fabric type are not Select fields today).
- Selection tiles that use `border-2 border-primary` when chosen are left as they are (the chosen state is meaningful).
