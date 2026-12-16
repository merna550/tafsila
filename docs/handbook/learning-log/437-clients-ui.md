---
date: "2026-12-16"
issue: "#437"
title: "Two features that need each other: pass the pieces in"
---

The client page needs the client's orders and the orders feature already needs clients, so importing one from the other would make a circle. The route now builds the order parts of the page (the "new order" button, the account card, the orders and payments tabs) and hands them to the client screen as slots. The colours of the order stages and the money text moved down to a small shared entity that both features read. Lateness is decided once, by the API, and sent as a flag so the list and the home screen cannot disagree.

Read: [Design system](../../frontend/design-system.md)
