---
date: "2026-12-29"
issue: "#560"
title: "Clients and stock on the shared table"
---

A server-paged list cannot be sorted on the client (it holds 20 of 24 rows), so the clients list pages by number with its own hook and has no sort, while stock holds every row and sorts; the row density is one `useSyncExternalStore` read of `localStorage`, so every table and switch follows one change without a context

Read: [Design system: Table](../../frontend/design-system.md)
