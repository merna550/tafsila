# ADR-481 · 2026-12-17 · Next.js security upgrade to 16.4.5

Date: 2026-12-17. Status: decided (cheap to reverse; delegated by Merna).

- Installed `next` 16.4.1 is affected by seven moderate advisories fixed in 16.4.5, including GHSA-7qx7-33qx-rqx2 (SVG rejection bypass in image optimization), GHSA-f3mh-rxg3-f5g2 (HttpOnly cookie exposure on Edge routes), GHSA-pc58-hwjq-p385 (cross-client response injection), GHSA-rhh4-g77r-r9qj, GHSA-vvgp-ww4w-46vf, GHSA-mfr8-8qww-v76h and GHSA-vc7v-qv4w-wrv8 (cache leaks). All have vulnerable range up to 16.4.4.
- First fixed version in the same major: **16.4.5** (checked with the npm registry advisory API; 16.4.5, 16.4.6, 16.5.x report none). Pinned exactly; `latest` (16.5.3) was not chosen to keep the change minimal.
- Only `apps/web/package.json` and the lockfile change. The tool message from `next dev` was verified independently, not trusted.
