# ADR-560 · 2026-12-28 · One shared table

Issue: #560 · Part of M10 (ADR-410) · Supersedes ADR-519 item 6

1. **One `Table`** in `@tafsila/ui` (extended, not a second component): white rounded box with a soft shadow, light header band, hairline rows, soft hover tint (no lift), sortable headers, optional row checkboxes with a bulk bar, density, a card form on narrow containers and a pagination footer. Approved by Merna on the design board `Table.dc.html`. ADR-519 item 6 (six tables stay hand-built) no longer holds: they move over in later PRs of this issue.
2. **Looks** (`look`): `card` (default), `plain` (no box, inside a card or dialog), `print` (no shadow or scroll box, header repeats), `hidden` (screen readers only). `narrow="cards"` switches by a **container query**, so a table in a narrow side card also becomes cards.
3. **No sort on a list the server pages**: sorting 20 of 24 clients would give a wrong answer. `useTableSort` is for screens that hold all their rows. A server sort needs an API parameter and goes to a follow-up.
4. **Selection and bulk bar ship in the component**, but are not switched on for clients: the board's bulk buttons (WhatsApp, export, hide) have no action behind them, and #560 adds no behaviour.
5. **The row is not clickable**; the link in the title cell is. Checkbox and menu share the row, and a clickable row has no keyboard equivalent.
6. **Density** is one preference per device (`localStorage`, `tafsila.table-density`), shared by all tables (added with the first screen that uses it).
7. **Digits are Western** (NFR-06), although the board draws Arabic-Indic ones.
8. **Stays out** (documented, with the reason): cards with a picture or several blocks, form editors where each row is a set of fields, label and value pairs (`dl`), steps and timelines, pickers and navigation lists, lists with fewer than three fields per row.
9. **Delivery** in seven PRs: the component (this one), then clients and stock, orders and payments, admin lists, measurement grids, the last three tables with the lint guard, and table-like lists.
10. **Status**: all seven PRs are delivered. The eight table-like lists (late payments, today's appointments, order payment history, order stock uses, the client's latest orders, similar prices, previous reports, the import rows) use `look="plain"` and `narrow="cards"`; the table guard has an empty allow-list. The import dialog is the first screen with row selection.
