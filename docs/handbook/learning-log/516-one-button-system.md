---
date: "2026-12-27"
issue: "#516"
title: "One button system"
---

One button system: a link that looks like a button is a `ButtonLink` that shares its classes with `Button`, so the two cannot drift. Variants are named by role (`primary`, `secondary`, `text`, `danger`), and TypeScript fails the build wherever a removed variant is still used.

Read: [Design system](../../frontend/design-system.md)
