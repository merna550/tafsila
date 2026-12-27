---
date: "2026-12-27"
issue: "#506"
title: "A request in the URL, applied once"
---

A screen can ask another one for something through the URL (`?setId=&ease=&seam=`). The receiving page parses each part alone, checks the set against the client's own list, and applies the request once with a key kept in its store, so a refresh or "back" does not undo her edits; a design already open in memory takes a new request over what it held.

Read: [Zustand](../tech/zustand.md)
