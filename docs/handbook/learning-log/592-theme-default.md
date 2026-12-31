---
date: "2026-12-31"
issue: "#592"
title: "A theme in the base tokens has no edges to escape"
---

The indigo look moved from the scope `data-brand="workshop"` to the base tokens, so dialogs and menus that render under `<body>` need no hook to be themed. A Tailwind scale that starts with `--radius-*: initial` drops every size it does not name: `rounded-xl` and `text-3xl` compiled to nothing and nobody was warned.

Read: [ADR-592](../../decisions/592-theme-default.md), [Design system](../../frontend/design-system.md)
