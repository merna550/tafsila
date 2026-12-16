# Screenshots for #435 (Size charts)

Taken with Playwright (chromium) against the dev route `/dev/workshop/size-charts`, which renders the real screen in the workshop frame; the API is mocked in the script (three charts of hers and the standard one, 17 measurements, six sizes). Desktop is 1280 px wide, mobile 390 px. Files are `<view>.<ar|en>.<desktop|mobile>.png`.

| View                                  | Files          |
| ------------------------------------- | -------------- |
| List and table                        | `list.*`       |
| Inline error (text that is no number) | `error.*`      |
| Auto-grade dialog                     | `auto-grade.*` |
| New-chart dialog                      | `new-chart.*`  |

Compared with `docs/design/workshop-canvas/renders/` (SizeCharts, NewSizeChart, AutoGrade): same block order and structure. Known differences:

- The renders draw an empty table; here the table shows all 17 measurements (the board shows 8), so the card is taller and scrolls sideways on mobile (first column sticks).
- Added a "Delete" button next to "Auto-grade" and a "Step between sizes" column as in the board's header; the board's step column is empty.
- The three "start from" cards show only the title; the hint of the chosen one is a line below them (the cards are too narrow for two lines).
- "Sizes in the chart" chips are read only and the base size is chosen in the select (the API takes the sizes from the source).
- The auto-grade dialog adds a "Preview of the last size" column, lists every measurement the base size has, and its apply button says "Apply to N sizes" as in the board.
- The list cards do not show "edited yesterday" (the list API has no per-chart edit summary); they show the size count only.
- Sidebar entries are the shell's current ones (no payments, reports or tools yet).
