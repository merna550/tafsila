---
date: "2026-12-17"
issue: "#480"
title: "Fonts live in the repo"
---

Fonts now live in the repo as woff2 files declared with `@font-face` and `unicode-range`, so a build never waits on Google; the browser downloads only the script (arabic or latin) a page actually shows.

Read: [Storybook](../tech/storybook.md)
