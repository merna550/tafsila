---
date: "2026-12-19"
issue: "#446"
title: "Margin is a markup, and money stays whole numbers"
---

A price built from cost uses integers all the way: piastres for money and thousandths of a unit for metres and hours, so 4,350 EGP at 80% is exactly 7,830 EGP and a test can prove it. Margin here is a markup on cost (price = cost x (1 + margin / 100)), the way the board and the workshops say it, not a share of the price. The price history is a database trigger event, so a hand edit and an applied quote are logged the same way.

Read: [Pricing](../../backend/tutorials/workshop-pricing.md)
