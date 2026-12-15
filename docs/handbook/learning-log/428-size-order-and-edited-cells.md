---
date: "2026-12-16"
issue: "#428"
title: "A stored size order and remembered hand edits"
---

JSON objects have no reading order, so a chart stores its size order next to the sizes; grading then walks that order from the base size and skips the cells a person edited by hand, which the API remembers by comparing each save with the stored chart.

Read: [Workshop size charts](../../backend/tutorials/workshop-size-charts.md)
