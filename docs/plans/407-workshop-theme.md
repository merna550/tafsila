# Plan #407 · Workshop brand: scoped indigo theme

**Reuse:** `scripts/gen-tokens.mjs` (extended, not copied) already turns `tokens.json` into `tokens.css`; `design-tokens-contrast.test.mjs` already checks WCAG pairs (now runs once per theme); `packages/ui` components need no change because Tailwind utilities read the CSS variables the scope overrides.

**Approach:** a `workshop` group in `tokens.json`; the generator emits a second block `[data-brand="workshop"]`; `order-*`/`late-*` status tokens are global; Alexandria via `next/font` in the locale layout (`preload: false`); one Storybook story showing both themes.

**Files:** `docs/design-system/tokens.json`, `scripts/gen-tokens.mjs` (+ tests), `scripts/design-tokens-contrast.test.mjs`, `packages/ui/src/tokens.css`, `packages/ui/src/workshop-theme.stories.tsx`, `packages/ui/e2e/stories.spec.ts`, `apps/web/src/app/[locale]/layout.tsx`, docs.

## Deviations

- The story's visual baselines are not committed: they need the docker run (same as #265), so the story is listed in `SKIPPED_PREFIXES` with this issue number.
- Chalk coral failed the text-contrast test (3.7:1 on white). It stays a fill colour, is banned as text in the workshop theme, and the text colour on it is a darker derived ink.
