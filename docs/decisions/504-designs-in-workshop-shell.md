# ADR-504 · 2026-12-27 · All /designs pages in the workshop shell; Library and NewPattern in the workshop look

**Context:** #504 moves the pattern screens into the workshop area. The boards Library and NewPattern map to `/designs` and `/designs/new`; PhotoToPattern and GeneratePattern are split into #505 and #506.

**Decision:**

- All `/designs/**` pages join the workshop shell now, ahead of brand stage 2 (narrows ADR-407 point 3 for these pages). URLs are unchanged. Pattern pages turn indigo through the tokens; engine output and exports do not change. The projector pages stay in their own group but also lose the old top bar.
- `/designs/new` stays a page (deep links with `?clientId=` and the back button keep working), drawn as the board's panel with three start cards. "Copy one of mine" is disabled with the text "Soon" because there is no copy endpoint.
- Not built because the API has no data for them: category tabs with counts, "used in N orders", real piece drawings on the card. Each needs a small API issue if Merna wants it.
- The names stay "تصاميمي" / "My designs" (glossary) instead of the board's "باتروناتي".
- The print rule: `SidebarShell` hides its sidebar when printing, so the direct-cut sheet prints without it.

**Reason:** cheap to reverse; no schema, endpoint or data change.

**Update (#543):** the start-cards part of this decision is superseded by [decision 543](543-editor-start-screen.md).
