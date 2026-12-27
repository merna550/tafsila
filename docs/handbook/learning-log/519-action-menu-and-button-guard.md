---
date: "2026-12-27"
issue: "#519"
title: "Row action menu and the button guard"
---

A row keeps one visible action and puts the rest in an `ActionMenu` (a Radix dropdown menu), so a screen has few button looks. A lint rule then fails any new hand-styled `<button className>` in the web app, so the system cannot drift back; the few exceptions are listed with a reason.

Read: [Design system](../../frontend/design-system.md)
