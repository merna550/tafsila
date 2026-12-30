---
date: "2026-12-30"
issue: "#551"
title: "Reading a hostile drawing"
---

An SVG file is a small web page: it can hold scripts, load pictures and define text that grows without end. The usual answer is to clean it, but a cleaner that misses one case is a hole. We only take attributes out as text and draw everything again from numbers, so there is nothing to clean. The surprise was the opposite danger: libraries that are too friendly. `svgpath` keeps the good half of a broken path, and half a piece looks like a piece. For a pattern, reading wrong is worse than refusing, so a shape that is not completely understood is counted as left out.

Read: [decision 551](../../decisions/551-svg-import.md), [XXE and entity bomb](../glossary.md#xxe-and-entity-bomb) and [Web Worker](../glossary.md#web-worker)
