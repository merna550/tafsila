---
date: "2026-12-20"
issue: "#441"
title: "A public form is a door: close it three times"
---

The request page is the first place where a stranger can write to our database. The table has no insert grant at all; only a private function, callable by the API's own role, creates a row, and it counts the daily cap under a lock so two parallel requests cannot both slip in. The route adds a per-address limit and a honeypot field that quietly drops bots, and every "no" (unknown slug, link off, switch off) looks the same so the page cannot be used to discover workshops. The answer carries only the signed photo upload URLs, so nothing stored can be read back.

Read: [Public requests tutorial](../../backend/tutorials/public-requests.md)
