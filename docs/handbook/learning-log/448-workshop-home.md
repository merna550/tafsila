---
date: "2026-12-18"
issue: "#448"
title: "One screen, two sources of truth would drift: compose, do not copy"
---

The workshop home shows money that the payments page also shows. Writing a second query for "collected this month" would give two copies of the rules (Cairo days, voided payments, what counts as late), and sooner or later the two screens would disagree. So the home endpoint calls the two report services that already exist and only adds the counts they lack. A test compares the home with the payments endpoints, so a drift fails the build. The chart is drawn with plain elements, and a hidden table gives a screen reader the same six numbers.

Read: [Design system](../../frontend/design-system.md)
