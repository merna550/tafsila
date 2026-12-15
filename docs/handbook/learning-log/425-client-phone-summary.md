---
date: "2026-12-15"
issue: "#425"
title: "One normalised phone per client"
---

A client phone is cleaned once in the service (`normalizeClientPhone`), stored as E.164 and made unique per workshop by a partial unique index; the list summary and filters are correlated sub-selects in the same query, so a page never costs one query per client.

Read: [Add an endpoint](../../backend/tutorials/add-endpoint.md)
