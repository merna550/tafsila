# Plan 591-f: UI fidelity pass, group F (admin, design details, new pattern)

Part of #591. Targets: Merna's screenshots (`admin-users/sizes/fabrics`, `design-details`, `new-pattern`), which win over the renders; boards `Admin.dc.html`, `EditorStart.dc.html`, the shared Table (ADR-560).

## Changes

1. Admin shell: the title row (h1, line under it, actions) now sits above the tabs on every admin page (`AdminSectionHeader` renders the tabs); tabs are an underlined row. The layout no longer draws the tabs.
2. Users: "Admin" title with the privacy line as its subtitle, the four numbers in one card, search and a status select inside the same card as the table (plain table, no density switch), avatar initial in the name cell, a separate "Verification" column.
3. Size chart: value cells are borderless tinted boxes (changed ones keep the accent tint).
4. Fabrics: search and status filter in the table card, level bars with the number, trash button next to "Edit".
5. New pattern: no outer card or breadcrumb, client chip in the header row, compact cards (library, file, scratch), drop area with the steps card beside it, "Or start from a ready model" heading.
6. Design details: the steps list sits in a card and shows numbers.

## Deviations

- Fabric swatches (colour squares) in the screenshot: the catalogue has no colour data, not invented.
- Table header tint comes from a class on the shared `Table` wrapper, no change to `packages/ui`.
- Removed copy that nothing shows any more: plan labels (free/Pro/Workshop), supported-formats row and trace step of the file panel, close button of the new-pattern card, engine block text.
- Not run in a browser here; everything is aligned from the code and the screenshots and is unverified visually (390 px included).
