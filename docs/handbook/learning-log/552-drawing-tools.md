---
date: "2026-12-30"
issue: "#552"
title: "One state for what is half done, one command for what is finished"
---

A shape that is being drawn is not part of the drawing yet. If every click changed the document, undo would remove one point at a time for ever, half a shape would be saved, and other pages would see it. So the points live in a small state of their own, a pure value that tests can build by hand, and only the last click turns them into a single command. Undo then has two meanings that people expect without being told: one point back while drawing, one shape back afterwards. Dragging works the same way, with a draft that is the document with the command already applied, so what is seen during the drag is exactly what is kept.

Read: [decision 552](../../decisions/552-drawing-tools.md) and the Pattern editor section of the [frontend README](../../frontend/README.md#pattern-editor)
