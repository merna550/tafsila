# Decision 506 · 2026-12-27 · A pattern with a client's measurements opens an existing pattern; nothing is generated or charged

**Context:** The `GeneratePattern` board is a dialog over a client's measurements: choose one of my patterns, ease, seam allowance, preview, "generate and open" (issue #506).
**Decision:**

1. **The result is a new version of the same pattern, not a copy.** The dialog only opens `/designs/{id}/pattern`; saving stays an explicit action there. Orders keep pointing to their own version.
2. **The URL carries the request**: `?clientId=&setId=&ease=&seam=side:15,hem:30` (mm). Each part is parsed alone; anything invalid or outside 0-50 mm is dropped, and `setId` without `clientId` is dropped. The page applies a request once (a key in the page store) and removes `setId`, `ease` and `seam` from the address after a save.
3. **The set must be in that client's own list.** Otherwise her newest set is used and the page says so.
4. **Only patterns with a saved version can be chosen**: a design without one has no stored choices to draw.
5. **The quick preview is the real engine** in the worker, with the chosen set; never a made-up drawing.
6. **Nothing is charged, checked or shown about credits.** The flow creates no design, which is the case FR-BILL-01 already leaves free ("regenerations of the same design with new measurements").
7. **Differences from the board:** ease is fitted / regular / loose (what the engine takes), seam allowance is five values by edge in a folded section, "link to an order" is left out (an order links a saved version; the order form does it, #433), trousers and abaya are not shown (not drawn by the engine, SRS §1.2).
   **Reason:** The smallest change that keeps drawing in the engine and saving explicit, with no new endpoint.
   **Alternatives:** copy the design per client (clutters the library and splits history); a `setId`-only URL (a refresh would drop ease and seam); no preview (the board has one).
