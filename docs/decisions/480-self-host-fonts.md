# ADR-480 · 2026-12-17 · Self-host fonts with plain @font-face

## Context

`next/font/google` fetched IBM Plex Sans Arabic and Alexandria from Google at build time; font fetch errors failed `e2e` and Docker builds several times.

## Decision

1. The woff2 files (arabic and latin subsets only; Plex 400/500/600, Alexandria 500/600/700) come from the OFL-licensed `@fontsource` npm packages and live in `apps/web/src/fonts` with their `OFL-*.txt` licences (about 320 KB).
2. `apps/web/src/app/fonts.css` declares them with `@font-face` (`font-display: swap`, same `unicode-range` as Google's subsets), imported by the locale layout.
3. **Plain CSS instead of `next/font/local`:** `next/font/local` cannot give two files (arabic, latin) the same family and weight with a `unicode-range`, so one file per weight would drop a script. The families are declared under their real names, so the token fallback `var(--font-plex, "IBM Plex Sans Arabic")` and `var(--font-alexandria, "Alexandria")` resolve with no token change.
4. Alexandria still loads only when a heading uses it (no preload); Plex is no longer preloaded by Next (small cost, no layout change).

## Alternatives

`next/font/local` with merged subset files: needs font tooling in the build and a per-weight merge step; rejected as heavier for no gain.
