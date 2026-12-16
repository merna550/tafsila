---
date: "2026-12-16"
issue: "#431"
title: "A public read without opening the tables"
---

The public workshop card has no account behind it, so instead of letting anonymous visitors read a table, the API calls one `security definer` function that returns only the public columns and only when the request link is on. The stats it shows come from the same function the workshop's own screen uses, computed from orders and their history, never stored, so they cannot drift. A locked slug keeps shared links alive.

Read: [Workshop profile](../../backend/tutorials/workshop-profile.md)
