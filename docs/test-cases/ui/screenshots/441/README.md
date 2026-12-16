# Screenshots for #441 (Public request page)

Taken with Playwright (Chrome, deviceScaleFactor 1) against `next dev` on `/w/pro-workshop` and `/en/w/pro-workshop`; the API is mocked in the script (the seeded workshop card, a `201` answer and a mocked storage upload). Desktop is 1280 px wide, mobile 390 px (full page, so the sticky top bar appears mid-page). The orange "Insight" badge is the Next.js dev overlay, not the app. Files are `<ar|en>-<desktop|mobile>-<view>.png`.

| View                                  | Files       |
| ------------------------------------- | ----------- |
| The page: summary card and the form   | `*-page`    |
| The empty form sent (required errors) | `*-errors`  |
| The thank-you after sending           | `*-success` |
