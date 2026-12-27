# Plan #511: Fix dropdowns that open behind dialogs

Copy of the approved plan comment (2026-12-27).

**Plan (from the audit, root cause confirmed in a browser):** `select.tsx:49` uses `z-dropdown` (1000); `modal-frame.tsx:61,66` uses overlay 1200 and dialog 1300 (tokens in `packages/ui/src/tokens.css`). Raising the menu to 1350 made picking "lining" work. Steps: add a token above the dialog (e.g. `--z-popover: 1400`, below toast 1400 order check) and use it in Select and Tooltip; keep dropdown token for page-level menus only if still needed. Add a unit test on the token order and an e2e that clicks an option inside the stock add dialog. No API or data change.

## Deviations

- The plan's `--z-popover: 1400` would equal `--z-toast: 1400`, so the token is `1350` (between modal 1300 and toast 1400).
- `--z-dropdown` is removed rather than kept: after the change nothing in the repo used it (page-level menus do not exist), and keeping an unused token is dead code. Select and Tooltip now use `z-popover`.
- The e2e lives in `apps/web/e2e/dialog-select.spec.ts` (stock add-item dialog, as the plan says); the token-order unit test is `packages/ui/src/tokens.test.ts`.
