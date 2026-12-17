# Tutorial: workshop portfolio

The portfolio is up to 24 photos a workshop shows on its public card (FR-WS-17, ADR-439).

1. **Pick from delivered orders.** `GET /api/workshop/portfolio/candidates` lists delivered orders that have photos (title and signed photo URLs; never the client).
2. **Or upload.** `POST /api/workshop/portfolio/upload-url` with `{ contentType, sizeBytes }` returns a signed upload; PUT the file to `signedUrl`.
3. **Add.** `POST /api/workshop/portfolio` with `{ source: "order", orderId, photoIndex, caption, confirmed: true }` or `{ source: "upload", path, caption, confirmed: true }`. `confirmed` must be `true` (no face shows, or the client agreed). An order photo is copied to the portfolio folder, so the item owns its file. Errors: `PORTFOLIO_LIMIT`, `PORTFOLIO_DUPLICATE`, `ORDER_PHOTO_NOT_FOUND`, `PHOTO_NOT_FOUND`.
4. **List, reorder, remove.** `GET /api/workshop/portfolio`, `PUT /api/workshop/portfolio/order` with every id once, `DELETE /api/workshop/portfolio/{id}` (the copy is deleted too).
5. **Public.** `GET /api/public/workshops/{slug}` returns `portfolio: [{ id, url, caption }]` for a workshop whose request link is on.

See also [workshop profile](workshop-profile.md) and [workshop orders](workshop-orders.md).
