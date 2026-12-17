# Screenshots for #444 (Client approval page)

Taken with Playwright (Chrome, deviceScaleFactor 1) against `next dev` on `/a/<token>` and `/en/a/<token>`; the API is mocked in the script (the spec, the approve answer and a 404 for a wrong link). Desktop is 1280 px wide, mobile 390 px (full page). The orange "Insight" badge is the Next.js dev overlay, not the app. Files are `<ar|en>-<desktop|mobile>-<view>.png`.

| View                                    | Files        |
| --------------------------------------- | ------------ |
| The spec the client is asked to approve | `*-page`     |
| After "approve": the approved state     | `*-approved` |
| A wrong, expired or replaced link       | `*-invalid`  |
