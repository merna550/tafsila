---
date: "2026-12-27"
issue: "#511"
title: "Selects above dialogs"
---

Selects and tooltips inside a dialog were drawn behind it: both used a layer lower than the dialog's. Now one named layer, `z-popover`, sits between the dialog and the toasts, and a test checks the order of the layers

Read: [Z-index (stacking order)](../glossary.md#z-index)
