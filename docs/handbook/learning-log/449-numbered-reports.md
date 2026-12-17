---
date: "2026-12-17"
issue: "#449"
title: "A number that never repeats"
---

Every issued report gets a number like `2026/003`. Two requests at the same moment must not get the same one, so the number does not come from "count the rows and add one". A small counter row per workshop and year is advanced with one SQL statement (`insert ... on conflict do update ... returning`), inside the same transaction that writes the report. The database serialises that statement, so parallel requests line up, and if the insert fails the whole transaction rolls back and no number is lost. The report's data is not stored: opening it again recomputes it from today's records, only the number, period and options stay fixed.

Read: [ADR-449](../../decisions/449-reports-api.md)
