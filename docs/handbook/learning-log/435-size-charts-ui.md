---
date: "2026-12-16"
issue: "#435"
title: "Show the server's rule, not a generic error"
---

The API already knew which cell broke which rule and said so in Arabic and English, but the web client threw that part of the error body away, so a screen could only say "something is wrong". `ApiError` now keeps the `issues`, and the size table shows the rule next to the size it is about. Cells also save on blur by sending the whole chart, and grading is previewed with the very function the server uses, so the preview cannot disagree with the result.

Read: [Design system](../../frontend/design-system.md)
