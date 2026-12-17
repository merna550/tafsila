---
date: "2026-12-17"
issue: "#439"
title: "Copy a photo instead of pointing at it"
---

A public photo URL is built from the object's path, so pointing a portfolio item at an order's photo would put the order id in a link anyone can read. The API copies the object into the workshop's portfolio folder when a photo is picked. The item then owns its file: the public link shows no order, and deleting the order cannot break or leak the portfolio. The price is a little storage, which photos scaled to 1600 px keep small.

Read: [Workshop portfolio](../../backend/tutorials/workshop-portfolio.md)
