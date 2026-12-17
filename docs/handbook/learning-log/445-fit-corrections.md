---
date: "2026-12-17"
issue: "#445"
title: "Validate first, write once"
---

A fitting changes measurements, never points. To keep that safe the apply first computes everything in memory (new measurements, measurement rules, the engine's report) and only then writes the set, the version and the links in one transaction. A refused pattern therefore leaves nothing behind, with no cleanup code to get wrong.

Read: [Order photos tutorial section](../../backend/tutorials/workshop-orders.md)
