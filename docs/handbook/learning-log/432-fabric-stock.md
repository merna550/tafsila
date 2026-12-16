---
date: "2026-12-16"
issue: "#432"
title: "A quantity that is only a sum of movements"
---

The quantity of an item is never typed in: users can only add rows to an append-only movements table, and a trigger that locks the item row applies each one, refusing any that would go below 0. Two people using the same cloth at once queue up instead of overselling it, and a wrong count is fixed with an adjustment that keeps the history.

Read: [Fabric stock](../../backend/tutorials/workshop-stock.md)
