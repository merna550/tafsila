---
date: "2026-12-29"
issue: "#549"
title: "Pattern document storage"
---

A save that was lost and a save whose answer was lost look the same from the page. So the page sends the same drawing again before a newer one, and the server says yes when it already holds that drawing. A small fake server that loses requests at random showed in seconds that the page never reports a false conflict, which no planned case could promise.

Read: [decision 549](../../decisions/549-pattern-document-storage.md), [optimistic lock](../glossary.md#optimistic-lock) and [autosave](../glossary.md#autosave)
