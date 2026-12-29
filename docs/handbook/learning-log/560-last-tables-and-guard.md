---
date: "2026-12-29"
issue: "#560"
title: "The last hand-built tables and the table guard"
---

A lint rule that bans the raw element is what keeps a shared component shared: after the last three hand-written tables moved into `Table` (a plain look for a side panel, a print look for the report sheet, a hidden look for a chart's text alternative), `<table>` in `apps/web/src` fails lint, and an allow-list with a reason per file is the only way out (it is empty today); the same pattern as the button guard

Read: [Design system: Table](../../frontend/design-system.md)
