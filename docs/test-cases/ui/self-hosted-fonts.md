# Test cases — Self-hosted fonts

| Field        | Value                   |
| ------------ | ----------------------- |
| Issue        | #480                    |
| SRS          | NFR-06                  |
| Area         | ui                      |
| Last updated | 2026-12-17 (by PR #480) |

## Test data

No account needed.

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID           | Title                      | Priority | Preconditions    | Steps                                                | Expected result                                         | Automated by    | dev | staging |
| ------------ | -------------------------- | -------- | ---------------- | ---------------------------------------------------- | ------------------------------------------------------- | --------------- | --- | ------- |
| TC-UI-480-01 | No request to Google Fonts | High     | Browser devtools | 1. Open /ar and /en with the Network tab             | No request to fonts.googleapis.com or fonts.gstatic.com | manual only     | ⬜  | ⬜      |
| TC-UI-480-02 | Fonts served from the app  | High     | None             | 1. Open /ar 2. Check the Network tab for woff2 files | IBM Plex Sans Arabic woff2 loads from /_next/static     | manual only     | ⬜  | ⬜      |
| TC-UI-480-03 | Snapshots unchanged        | High     | CI               | 1. Run the visual e2e                                | No snapshot changes                                     | `pnpm test:e2e` | ⬜  | ⬜      |
