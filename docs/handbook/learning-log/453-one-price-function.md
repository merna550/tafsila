---
date: "2026-12-18"
issue: "#453"
title: "One price function, two callers"
---

The pricing screen moves a margin slider and the suggested price changes at once. The numbers do not come from a copy of the formula in the browser: the screen calls `priceQuote`, the same small function in `packages/utils` that the API uses when it saves the quote. Money stays in whole piastres, so there is no rounding drift, and a test checks that the screen's cost always equals what `priceQuote` answers for random lines.

Read: [ADR-453](../../decisions/453-pricing-screen.md)
