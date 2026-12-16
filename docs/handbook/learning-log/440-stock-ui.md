---
date: "2026-12-16"
issue: "#440"
title: "Store the small unit, show the human one"
---

Cloth is kept in centimetres in the database so every quantity is a whole number and adding or subtracting never drifts, but the person measures cloth in metres. The conversion sits in one tiny shared helper: show metres (centimetres divided by 100) and read what she types back into centimetres, with a test that any number shown can be typed back and gives the same stored value. The order page needed the stock dialog while the stock page needs the orders, so the order list is loaded by the orders side and handed over, and the stock side never imports orders.

Read: [Design system](../../frontend/design-system.md)
