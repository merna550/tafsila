---
date: 2026-12-15
issue: 429
title: Dry run before a bulk write
---

A bulk import asks the server twice with the same endpoint: first with `dryRun: true`, which only reports what would happen per row, then for real. The browser never needs the whole client list, and the server stays the only judge of phone rules and plan limits. The write is one `insert ... on conflict do nothing`, so a number added in another tab in between is skipped instead of failing the batch.

Read: [decision 429](../../decisions/429-client-import.md)
