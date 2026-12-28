---
date: 2026-12-28
issue: 528
title: One list of locked fields, and a second check in the database
---

A rule that lives in one list (the locked fields) is easy to extend: adding the two stock link ids was a two-line change, because the guard reads the list. The database function re-checks the same ids under the order lock, because the API check and the write are not one step.

Read: [docs/decisions/528-lock-stock-links.md](../../decisions/528-lock-stock-links.md)
