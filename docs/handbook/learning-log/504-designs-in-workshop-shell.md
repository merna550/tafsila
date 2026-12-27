---
date: "2026-12-27"
issue: "#504"
title: "Moving pages into the shell"
---

Moving a page into the workshop shell is a folder move plus one path in `WORKSHOP_PATHS`; the app frame then drops the old top bar. A shell with a sidebar must hide it when printing (`print:hidden`), or a printed sheet loses 256px.

Read: [Design system](../../frontend/design-system.md)
