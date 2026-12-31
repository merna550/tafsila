# Plan: UI fidelity pass, group C (#591)

Part of #591. Screens: record payment dialog, use stock dialog, pricing. Target: Merna's screenshots (`record-payment.png`, `use-stock.png`, `pricing.png`); where a screenshot and a render differ the screenshot wins (coordinator correction).

## Changes

- Shared `Dialog` gets an opt-in `sectioned` prop: header with title and description over a divider, body, tinted footer over a divider. Existing dialogs are unchanged.
- `SegmentedControl` gets an opt-in `fill` prop (equal-width choices).
- Record payment: subtitle "remaining", centred amount card with a big number, full-width quick choices, method and date side by side, receiver full width with a placeholder, footer with "Record {amount}" and cancel.
- Use stock: title "Use from stock", subtitle, locked order shown as a dashed card, example placeholder in the quantity field, footer band.
- Pricing: title "Price the piece" with piece and number under it (breadcrumb removed), cost table with column heads, bin icon, summary row (workshop costs, total), price card in white with the margin, the round button and the two actions (set price, save as template) moved into it.

## Deviations

- The date field stays a native date input; its empty state shows the word "Today" over it instead of a placeholder (a date input has no placeholder).
- The payment dialog's amount number uses the largest step of the type scale (2rem), a little smaller than the screenshot.
- Group B/#592 own tokens and fonts; nothing here changes them, so colours follow whatever the tokens are when this merges.
- The pricing page keeps the "fabric calculator" link and the settings note below the table (the screenshot has the note only).
- Hints "leave empty for today / for your name" are gone from the payment dialog (the screenshot has none); the behaviour (empty means today / your name) is unchanged.

## Not verified

- 390 px was checked in the code (cells stack under the kind) but not re-shot after the last spacing tweak.
- English was not re-shot after the final edits.
