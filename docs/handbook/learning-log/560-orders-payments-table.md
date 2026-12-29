---
date: "2026-12-29"
issue: "#560"
title: "Orders and payments on the shared table"
---

The same table serves a list the server pages (movements: offset in the query key, no sort) and a list the screen holds whole (balances and orders: `useTableSort` in the screen); the page a user chose is stored with the search it was chosen for, so a new search falls back to page 1 without an effect

Read: [Design system: Table](../../frontend/design-system.md)
