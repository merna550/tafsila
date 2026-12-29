---
date: "2026-12-29"
issue: "#575"
title: "The editor saves by itself"
---

Autosave looks like one timer, but the interesting part is what the page believes about the server. It keeps the last known revision, and whether the server may already hold a drawing marked as edited, even when the answer of that save was lost. Without the second fact, pressing undo right after a save would have sent a drawing the server must refuse. A conflict is not an error to hide either: both drawings are good work, so the screen keeps one as a version and lets the user pick.

Read: [decision 575](../../decisions/575-editor-saving.md), [autosave](../glossary.md#autosave) and [optimistic lock](../glossary.md#optimistic-lock)
