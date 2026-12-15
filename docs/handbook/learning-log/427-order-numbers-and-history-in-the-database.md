---
date: "2026-12-16"
issue: "#427"
title: "Numbers and history are written by the database"
---

An order number comes from a counter row locked by a `before insert` trigger, so parallel creates never collide and a deleted number is never reused; the stage history is written by a definer trigger and users have no write grant, so nothing can skip or forge it, even a direct update.

Read: [Workshop orders](../../backend/tutorials/workshop-orders.md)
