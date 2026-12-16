---
date: "2026-12-16"
issue: "#433"
title: "Overlays escape the theme scope"
---

A drawer, dialog or select menu renders in a portal under `<body>`, outside the element that carries `data-brand="workshop"`, so it came out teal. The shell now also sets the scope on `<body>` while it is mounted. The orders screen got a board / list switch kept in the address, and the stage track reads its dates from the order history.

Read: [Design system](../../frontend/design-system.md)
