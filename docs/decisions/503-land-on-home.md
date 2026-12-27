# ADR-503 · 2026-12-27 · The start page after sign-in is `/home`

**Context:** #503. The placeholder `/dashboard` page was kept as the sign-in landing in #448 only because it hosted sign-out, the phone-not-verified notice and the welcome tracker.

**Decision:**

1. `DEFAULT_AFTER_SIGN_IN` is `/home` (workshop home). All fallbacks use that constant.
2. The placeholder `/dashboard` page is deleted. `/dashboard` and `/en/dashboard` (and anything below) redirect to `/home` through `redirects()` in `next.config.ts` (not permanent).
3. The phone notice and the welcome tracker now render on the workshop home. Sign-out stays in Settings; a menu in the workshop shell is a separate issue.
4. `/home` is in the proxy guard's protected prefixes (the old `/dashboard` entry is dropped).

**Supersedes:** point 2 of ADR-448 and the "Start page stays /dashboard" deviation in the #448 plan.

**Reason:** the landing page should be the real home; cheap to change back.
