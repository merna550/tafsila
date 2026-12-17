# Plan: upgrade Next.js to the patched release (#481)

1. Verify the advisory independently (npm bulk advisory API): next 16.4.1 is in the range `<=16.4.4` of seven moderate advisories (e.g. GHSA-7qx7-33qx-rqx2, GHSA-f3mh-rxg3-f5g2, GHSA-pc58-hwjq-p385); 16.4.5 is the first release with no advisory.
2. Bump `next` 16.4.1 -> 16.4.5 in `apps/web/package.json` only (no `eslint-config-next` or `@next/*` pins exist); refresh the lockfile.
3. Run `pnpm quality && pnpm test`, `pnpm --filter ./apps/web build`, wait for CI (visual snapshots unchanged).

## Deviations

None.
