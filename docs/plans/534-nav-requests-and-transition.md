# Plan #534: remove the Requests nav item and add a section transition

Approved plan (size:S, sonnet).

1. Remove `REQUESTS_ITEM` from `workshopSections`; the banner on `/orders` and `?requests=1` stay.
2. Move `RequestsNavBadge` to the Orders item; drop the dead `requests` nav key and message.
3. Wrap the page in a div keyed by the first path segment with `animate-fade-in` only after a section change (hook `use-section-transition.ts`); reduced motion is handled by the global rule in `tokens.css`.
4. Tests: nav and shell unit tests, hook unit test, e2e `workshop-nav.spec.ts`. Docs: test cases, decision file, frontend note.

## Deviations

The hook's logic is split into pure functions (`sectionOf`, `nextSectionState`) because the repo has no hook-testing library; the unit test covers them.
