# ADR-439 · 2026-12-17 · Portfolio: owned copies, per-photo confirmation, public read through one function

**Context:** #439 lets a workshop show up to 24 photos on its public card (FR-WS-17). The photos are public, so a mistake leaks a client.

**Decision:**

- An item holds only `photo_path`, `caption` (120 characters), `position` and a weak `order_id` link (`on delete set null`). Nothing about the client is stored; the public card returns `{ id, url, caption }` per item and a strict schema refuses anything else.
- Every portfolio photo is its own object at `order-photos/<owner>/portfolio/<uuid>.<ext>`: an upload, or a copy the API makes of a delivered order's photo. The public signed URL therefore shows no order id, and deleting the order or its photo does not touch the portfolio; removing an item removes its copy.
- The owner must confirm "no face shows, or the client agreed" for each add (`confirmed boolean check (confirmed)`, the API requires `true`). This replaces the board's automatic face hiding (ADR-410 point 8).
- Limit of 24 is a `before insert` trigger with an advisory lock (parallel adds cannot pass it). Reordering is up/down buttons that rewrite `position` (only that column is updatable by users).
- Public read: `private.public_portfolio(slug)` (security definer, closed to `authenticated`, granted to `api_app`), only for a workshop whose request link is on; the API signs each path for 5 minutes.
- Storage policies for the `portfolio` folder require the first folder to be an owner the caller may act for with `profile`, the second to be `portfolio` and the name to be `<uuid>.(jpg|png|webp)`; the order policies of #436 are unchanged.
- The profile screen shows the request link switch only when `REQUEST_LINK_PUBLIC_ENABLED` is on (read on the server page).
- Refusals come before side effects: the service checks the 24 limit and duplicates before it copies, removes the copy when the insert fails, removes the object before the row on delete (a storage failure leaves the item so the delete can be repeated), and `upload-url` refuses once 24 files sit in the owner's portfolio folder (unused uploads cannot pile up). The DB check on `photo_path` allows only `<owner>/portfolio/<uuid>.(jpg|png|webp)`.
- The public card is sent with `Cache-Control: no-store` (signed URLs expire in 5 minutes).
- The portfolio is scoped to the caller's own user id (`ctx.userId`) until team roles arrive (#442); then the services must use the workshop owner id that `workshop_owner_ids('profile')` returns.

**Accepted residual risk (resolve before the beta, with the other public-link risks):** photos are scaled in the browser, which strips metadata, but the server does not re-encode them, so a client that bypasses the browser could upload a file with EXIF (GPS). Fix before the beta: re-encode public photos on the server. The required confirmation text now says that the photos are public.

**Reason:** copying costs a little storage (photos are already scaled to 1600 px) and removes the two ways a public URL or a deleted order could expose or break a portfolio item. Each point is cheap to change.
