---
date: "2026-12-16"
issue: "#438"
title: "Reports without a second copy of the rules"
---

A report is a pile of rules (what counts as late, which day a payment belongs to, how percents round). Putting them in SQL would mean writing them again for the in-memory test adapter, and the two copies would drift. Here the database only returns small sums and the open orders; one service applies the rules, with "today" taken from the clock in Cairo time so a payment at 00:30 counts for the new day.

Read: [Payment reports](../../backend/tutorials/order-payments.md)
