---
date: "2026-12-22"
issue: "#454"
title: "One sheet for the preview and the printed page"
---

A report is drawn by one component, `ReportSheet`, whether you preview it or print it, so the two cannot disagree. The printed page needs only a few lines of CSS: `@page { size: A4 }` sets the paper, `thead { display: table-header-group }` repeats the heading row on every page, and `break-inside: avoid` keeps a row from being cut. "Save as PDF" is simply the browser's print dialog, so nothing is generated in our code.

Read: [ADR-454](../../decisions/454-reports-screen.md)
