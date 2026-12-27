---
date: "2026-12-27"
issue: "#518"
title: "A combobox and a nullable link for picking from stock"
---

A select cannot take free text and a datalist cannot show a second line, so the order form got a combobox (an input that also offers a list); the list is drawn inline under the field because a modal's scroll lock hides anything portalled outside it. The order keeps its text as the agreed value and only remembers, in a nullable same-owner foreign key, which stock item the text came from.

Read: [Design system](../../frontend/design-system.md)
