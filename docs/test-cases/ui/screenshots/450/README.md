# Screenshots for #450 (Incoming requests)

**Not taken in this build.** The build session could not download a browser (the sandbox blocks the Playwright CDN), so no PNG exists yet. To take them: run the app, open the dev route `/dev/workshop/orders/live?requests=1` (the real orders screen in the workshop frame, drawer open), mock `GET /api/requests` with three requests and `GET /api/orders` with a few orders, and save `<view>.<ar|en>.<desktop|mobile>.png` for `requests-drawer`, `accept-dialog`, `empty` and `orders-banner` (desktop 1280 px, mobile 390 px), as in `../439/README.md`.

Compared with `docs/design/workshop-canvas/renders/IncomingRequests.desktop.png` and `Orders.desktop.png` by reading the render, the differences to expect:

- The sidebar entry "Requests" is its own entry under "Orders" (it opens the drawer through `/orders?requests=1`); the render puts the badge on "Orders".
- The banner has a "Review requests" button; the render's banner is text only.
- Cards show the first photo as a tile and any extra photos as small thumbnails; with no photo, the client's initial on a tinted tile. Tags appear only for data that came (photos, measurements, needed by).
- The drawer is a wide start-side sheet; on a phone it is full width and the card stacks (photo above text). The render has no mobile version, so it is designed from the desktop one and the tokens.
- "Decline" opens a confirmation with a second button, "Decline and send a polite message". The render has a plain link.
- The footer shows the link and "Copy link" only when the workshop's link and public links are on.
- Colours come from the workshop theme tokens, never the board's hex values.
