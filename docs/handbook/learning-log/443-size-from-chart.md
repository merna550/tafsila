---
date: "2026-12-16"
issue: "#443"
title: "Reuse the save path so the rules cannot be skipped"
---

A "ready size" order needs measurements that look just like hand-typed ones, so the new route builds the values (a chart row plus one changed value) and hands them to the same save function the measurements screen uses. That function runs the engine's rules, so a bad change is refused in one place with the same messages, and nothing new needs testing for the rules themselves. The chart and the sets already keep millimetres, so no conversion happens on the server; only the form turns centimetres into millimetres.

Read: [Backend architecture](../../ARCHITECTURE.md)
