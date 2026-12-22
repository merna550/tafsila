---
date: "2026-12-18"
issue: "#450"
title: "Accepting a request in one transaction"
---

Accepting a public request touches four tables (client, order, payment, request), so it runs as one security-definer SQL function that locks the request row first: the second of two clicks finds it no longer `new` and is refused, which no API check alone can promise. The photo copy happens after the commit and reports `photosCopied` instead of failing the answer. Content uploaded by the public is only ever shown as an `<img>` from a short-lived signed URL.

Read: [Public request link tutorial](../../backend/tutorials/public-requests.md)
