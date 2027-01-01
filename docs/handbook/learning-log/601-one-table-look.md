---
date: "2027-01-01"
issue: "#601"
title: "One table frame: toolbar and footer belong to the table"
---

A list screen used to draw its own box, put its search above the table and hope the two looked alike. Now the shared `Table` takes a `toolbar` and a `footer` and draws one card around them, so every list has the same frame by construction; on a narrow container the box disappears and the cards stand alone.

Read: [Shared table decision](../../decisions/560-shared-table.md)
