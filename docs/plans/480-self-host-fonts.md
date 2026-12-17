# Plan 480 · Self-host fonts

1. Find every `next/font/google` use (only the locale layout; Storybook already uses `@fontsource`).
2. Copy the arabic + latin woff2 files for Plex 400/500/600 and Alexandria 500/600/700 from `@fontsource` into `apps/web/src/fonts` with OFL licences.
3. Declare them in `apps/web/src/app/fonts.css`, import in the layout, remove `next/font/google`.
4. Docs: ADR-480, design-system note, test cases, learning log.

## Deviations

`@font-face` CSS instead of `next/font/local`: it cannot express two subset files per weight with `unicode-range` (see ADR-480). Same family names, weights and `display`.
