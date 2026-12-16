# ADR-435 · 2026-12-16 · Size charts screens: save on blur, client-side export, read-only standard chart

**Context:** #435 puts the workshop size charts (#428) on screen: a list, an editable table, a new-chart dialog and auto-grade.

**Decision:**

- A cell saves when its box loses focus, by sending the whole chart (`PUT /api/size-charts/{id}`); the server marks the changed cells as edited by hand. Text that is not a number never leaves the browser and shows its message under the table.
- When the server refuses a save, the table shows the rule's own message (Arabic or English) with the size, and marks the cells it names.
- The standard chart is shown read only with "copy and edit", which opens the new-chart dialog on "start from the standard chart".
- Export builds the CSV in the browser with the shared writer (centimetres, byte order mark for Excel), labelled "Excel" with a note that it opens there.
- The sizes of a new chart come from its source; the dialog only chooses the base size, the naming and the name.
- Auto-grade previews the largest size with the same `gradeChart` the server runs and saves through `POST /api/size-charts/{id}/grade` with `apply: true`.

**Reason:** no API change; each point is cheap to change later.
