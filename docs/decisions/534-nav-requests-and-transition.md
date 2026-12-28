# ADR-534 · 2026-12-28 · No Requests entry in the sidebar; section fade

**Context:** Merna asked to drop "Incoming requests" from the sidebar (the orders section covers it) and to make opening a section feel interactive (issue #534).
**Decision:**

1. The sidebar has no Requests entry. The requests feature and API stay: the banner on `/orders` opens the drawer, and `?requests=1` still works.
2. The unread count badge moves to the Orders entry, so the owner sees new requests before opening orders.
3. Switching section fades the content in (`animate-fade-in`, ADR-517: opacity only, 200 ms). The wrapper is keyed by the first path segment, so detail pages do not replay it, and the first render has no animation (no flash). The global reduced-motion rule removes it. No extra delay.
   **Reason:** Opacity only means no layout shift; reusing the existing utility adds no tokens or keyframes.
   **Alternatives:** slide transition (moves layout, needs reduced-motion code); an animation delay (feels slow).
