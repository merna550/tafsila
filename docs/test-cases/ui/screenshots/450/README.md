# Screenshots for #450 (Incoming requests)

Taken with Playwright (chromium) against the dev route `/dev/workshop/orders/live` (the real orders screen in the workshop frame; `?requests=1` opens the drawer); the API is mocked in the script: three requests (one with a photo shown as a tinted placeholder), three orders, a workshop profile with the link on. Desktop is 1280 px wide, mobile 390 px. Files are `<view>.<ar|en>.<desktop|mobile>.png`: `requests-drawer.*`, `accept-dialog.*` (price 1500 typed), `empty.*` (no requests) and `orders-banner.*` (banner on the board, drawer closed). The small dark "Compiling" chip at the bottom is the Next.js dev indicator, not part of the app.

Compared with `docs/design/workshop-canvas/renders/IncomingRequests.desktop.png` and `Orders.desktop.png` the differences are:

- The sidebar entry "Requests" is its own entry under "Orders" (it opens the drawer through `/orders?requests=1`); the render puts the badge on "Orders".
- The banner has a "Review requests" button; the render's banner is text only.
- Cards show the first photo as a tile and any extra photos as small thumbnails; with no photo, the client's initial on a tinted tile. Tags appear only for data that came (photos, measurements, needed by).
- The drawer is a wide start-side sheet; on a phone it is full width and the card stacks (photo above text). The render has no mobile version, so it is designed from the desktop one and the tokens.
- "Decline" opens a confirmation with a second button, "Decline and send a polite message". The render has a plain link.
- The footer shows the link and "Copy link" only when the workshop's link and public links are on.
- Colours come from the workshop theme tokens, never the board's hex values.
