---
date: "2026-12-29"
issue: "#547"
title: "One lock for tests that write fixtures"
---

Two tests that write temporary files into a folder a scanner reads must not run at the same time. A small `mkdir` lock (the call fails if the folder exists) makes them take turns, even across separate processes.

Read: [Vitest](../tech/vitest.md)
