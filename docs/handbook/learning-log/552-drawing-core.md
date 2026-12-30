---
date: "2026-12-30"
issue: "#552"
title: "A new format version is safer than an optional field"
---

Adding an optional field to a stored format looks harmless, until a browser tab that was opened before the release saves. The schema of that old page drops what it does not know, so it would delete the new lines without any error. A new version number turns this into a refusal: the old page says that the drawing is too new, and the stored one stays whole. Reading upgrades old drawings step by step, so no row in the database has to be touched.

Read: [decision 552](../../decisions/552-drawing-tools.md), [migration on read](../glossary.md#migration-on-read) and [snapping](../glossary.md#snapping)
