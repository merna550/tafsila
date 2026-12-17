---
date: "2026-12-17"
issue: "#447"
title: "The page shows the API's numbers, it does not add them up"
---

The payments page has four cards, and every one of them is a value the summary API returns for the chosen period. The browser never sums the table's rows: if it did, a page of 20 rows and a total of 31 payments would disagree. The same idea keeps the order page right after a void: recording or voiding refreshes one shared query prefix, so the cards, the table, the order and its history are read again from the server together. The prefix lives in `entities/order` so the orders feature can refresh the payments page without importing it (no import cycle).

Read: [ADR-447](../../decisions/447-payments-screen.md)
