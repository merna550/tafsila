# Plan #601 · One table look everywhere, from Merna's new pictures

Reference: the orders list picture. Extend the shared `Table` (ADR-560 item 11) so the card frame, the toolbar slot inside the card, the header band, the footer with count and numbered pager and the end-of-row menu slot come from the component; move Clients first, then orders, payments, stock and the admin lists; check each at 390 px. Tokens only, Arabic and English, Western digits.

## Deviations

- Every table already used `Table`; the difference was the frame, so the work is in the component and in the screens that drew their own box or toolbar outside it, not a new table.
- Screens that are cards in a card (late payments, similar prices, previous reports, stock uses, import rows, size grids, printed sheets) keep their existing `look` (`plain` or the card): they have no toolbar and no pager, so the frame is already the same.
- No row menu added to Clients: there is no action for it yet (the slot exists and is tested).
- Lists that hold all their rows show the count only in the footer, not a numbered pager.
- The e2e check "workshop home … at 390 px" failed on this branch from 1 January: not the table, but the month names under the home chart (August to January in English is 22 px too wide; July to December fits), so `main` has it too. Fixed here because it blocks the merge: the labels use the short month name, and the test pins the widest six months so it no longer depends on today's date.
