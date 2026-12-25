---
date: "2026-12-25"
issue: "#501"
title: "One shell for the public auth screens"
---

The five auth screens now share one shell component instead of a hero layout each: a route group (`(screens)`) puts the shell in its layout, so the URLs do not change and the phone-verify page, which sits outside the group, keeps its own look. The theme is set both on the shell wrapper and on `<body>` (a shared hook), because dialogs render in a portal under `<body>` and would otherwise lose the theme.

Read: [Design system](../../frontend/README.md)
