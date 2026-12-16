---
date: "2026-12-16"
issue: "#430"
title: "A derived total kept by the database"
---

The paid amount of an order is no longer typed in; it is the sum of the live payments, rewritten by a trigger in the same transaction that takes a row lock on the order first, so two payments that arrive together queue up and the one that would pass the price is refused. A mistake is voided with a reason, never deleted, so the history stays honest.

Read: [Order payments](../../backend/tutorials/order-payments.md)
