# Plan #521: page entrance, list stagger, count-up, stage bars, matching skeletons

Approved plan comment: https://github.com/merna550/tafsila/issues/521#issuecomment-8120433235

CSS keyframes `rise`, `grow`, `shimmer` in `tokens.css`; `Reveal` and `useCountUp` in `packages/ui`; `Skeleton` variants `cards`, `board`, `profile`; `StatTile countUp`; `DataState skeleton`; home, orders board, client profile and designs wired. Tests: `reveal.test.tsx`, `use-count-up.test.ts`, `skeleton.test.tsx`, `stat-tile.test.tsx`, `motion.test.ts`, `DataState.test.tsx`, `e2e/reveal.spec.ts`.

## Deviations

- Stage bar grows in `--duration-slow` (320 ms) after a 320 ms delay, not 600 ms, so every duration stays a token (no literal ms in CSS).
- `useCountUp` logic lives in a pure `runCountUp(target, onValue, clock)` so it is unit-tested without a DOM (the repo has no jsdom); the hook is a thin wrapper.
- `StatTile` `value` became optional (ignored with `countUp`) so callers do not pass the number twice.
- Clients rows are not staggered (the screen is a table; tables fade with the page, as the plan says for stock). Stagger is on home blocks and the orders board cards. Shimmer is a `skeleton-shimmer` utility, not `animate-shimmer`, because it is the named exception to the token-only animate rule.
- Stage-bar e2e and count-up e2e against the live app are manual cases (TC-UI-521-02/03): they need the seeded API, which the Storybook-only Playwright project does not have.
