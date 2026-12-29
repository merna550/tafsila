# Plan: isolate the architecture-rules and button-guard tests (#547)

Root cause: both tests write temporary files under `apps/web/src` while dependency-cruiser and ESLint scan that whole folder. Run in parallel by vitest, one scan saw the other's file appear or vanish mid-scan ("Unexpected end of JSON input").

- Add `scripts/lib/fixture-lock.mjs`: an atomic `mkdir` lock per checkout (in the OS temp folder, stale after 10 minutes).
- Both tests take the lock in `beforeAll` and release it in `afterAll` after deleting their fixtures.

## Deviations

None.
