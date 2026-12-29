---
date: "2026-12-29"
issue: "#550"
title: "Pattern editor screen"
---

The editor keeps two drawings of a piece: the stitch line comes straight from the nodes and follows the pointer in the same frame, and the finished piece with its cut line arrives from a worker a moment later. That is why a drag stays smooth while the page never loads the engine. Asking a random test one plain question, "can every edit still be drawn", found that a node dropped exactly on its neighbour broke the drawing, which snapping would have made a daily event.

Read: [decision 550](../../decisions/550-editor-screen.md), [pattern document](../glossary.md#pattern-document) and [Web Worker](../glossary.md#web-worker)
