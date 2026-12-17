# Screenshots for #445 (Fitting corrections screen)

Taken with Playwright (chromium) against the dev route `/dev/workshop/orders/<id>/fitting`, which renders the real screen in the workshop frame; the API is mocked in the script (four corrections, a pattern at version 3, a waist hint). Desktop is 1280 px wide, mobile 390 px. Files are `<view>.<ar|en>.<desktop|mobile>.png`.

| View                            | Files                                                     |
| ------------------------------- | --------------------------------------------------------- |
| Full screen with a hint         | `page.*`                                                  |
| Apply refused (PATTERN_INVALID) | `refused.*` (desktop only: the notice and the toast area) |
| Order without a linked pattern  | `no-pattern.*` (note shown, apply disabled)               |
| Engine would refuse the result  | `invalid-preview.*` (red line in "what changes")          |

Compared with `docs/design/workshop-canvas/renders/FitCorrections.desktop.png` and `.mobile.png`. Same structure: title with the stage pill and the two buttons, the corrections card (numbered mark, name, "was", − value +, note, "+ another correction"), the indigo hint card with "update her permanent measurement" and "not now", the "what changes in the pattern" chips with the version note, and the front/back photo places. Known differences:

- **No mannequin picture.** No mannequin asset exists in the repo, so the "marks" card is a numbered list (same numbers and signed values as the rows) instead of a figure with lines.
- The photo places show "Front" and "Back" only; the render has a third dashed add tile (the API has two slots).
- The mark colours are indigo for taking in and orange for letting out (as in the render); the render also tints the values by sign, which we do too.
- The sidebar is the shell's current one (no payments, reports or tools group yet).
- The page title is "Fitting corrections · name"; the render's "due today" pill is not shown (no such field on the order).
- Digits are Western in Arabic, as the copy rules say; the minus is a real minus sign.
- Extra elements not in the render: the "also make this her newest measurements" box below the pieces card, a red refusal notice and a yellow no-pattern note.
- On mobile the marks and photos come first, then the rows, as in the render; the stepper sits under the name, the note under the stepper.
- Dev overlay badges are hidden in the screenshots.
