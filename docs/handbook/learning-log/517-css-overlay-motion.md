---
date: "2026-12-27"
issue: "#517"
title: "Overlay motion in plain CSS"
---

Overlays animate with CSS keyframes keyed on Radix `data-state`: Radix keeps a closing node mounted until its animation ends, so exit motion needs no JavaScript. One `prefers-reduced-motion` block turns everything off, and Radix then unmounts at once. Sheets slide along a `--dir-sign` variable so RTL mirrors.

Read: [Radix UI](../tech/radix-ui.md)
