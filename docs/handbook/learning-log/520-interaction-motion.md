---
date: "2026-12-27"
issue: "#520"
title: "Press, lift and a sliding indicator without a motion library"
---

Press and hover lift are two CSS utilities built from the motion tokens, so every card and control shares one recipe. They move `scale`, `translate` and `box-shadow` only, and the lift is wrapped in `(hover: hover)` so phones do not get stuck hovers. The tab indicator is one element moved with `transform`, measured by a small hook, which keeps layout still.

Read: [Radix UI](../tech/radix-ui.md)
