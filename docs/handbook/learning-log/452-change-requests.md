---
date: "2026-12-22"
issue: "#452"
title: "A rule belongs where the data changes"
---

"A change after approval needs a new approval" is easy to write as a UI convention and easy to break with one direct `PATCH`. So the API refuses the locked fields while the link is approved, and the one allowed path, a change request, does everything in one database transaction: apply the change, log only the difference with its reason, replace the link. The workshop can never read a token again, so the screen keeps the new URL in memory for as long as the card is open and nowhere else.

Read: [Client approval tutorial](../../backend/tutorials/client-approval.md)
