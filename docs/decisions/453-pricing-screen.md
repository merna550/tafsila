# ADR-453 · 2026-12-18 · Pricing screen: the client prices with the shared pure function

**Context:** #453 builds the Pricing board (FR-WS-23, FR-WS-24) on the API of #446 (ADR-446). The board is a proposal kept by ADR-410, not Merna's own design.

**Decision:**

1. **No money maths in the web app.** The draft is priced with `priceQuote` from `@tafsila/utils`, the same function the API uses, so the slider's suggested price and profit equal what the API will save. The screen only divides by 100 for display.
2. **Slider 0 to 200% in steps of 5; a number box beside it accepts up to the API's 500.** The starting margin is the quote's saved margin (50% for a prefill, ADR-446).
3. **Hourly rate and workshop costs are text plus a link to `/profile`;** the overhead percent cannot be overridden per quote on this screen (it can through the API). Labour lines are sent with their resolved unit cost.
4. **The loss card shows the newest loss-list entry** because the list has no garment type; it is information only and hidden when the list is empty.
5. **"Set the price on the order" = save the quote, then apply it;** a refusal (`ORDER_PAID_TOO_HIGH`) shows the API's own message and keeps the screen and the old price.
6. **The slider stays inside the feature** until a second screen needs one; the dark card uses the theme's ink (`bg-text`) and surface tokens, not the board's hex.
7. **Entries are elements handed in by the route** (`pricing` prop of the order page and a link in the edit form), so the orders feature never imports pricing.

**Reason:** one pure function means the screen cannot drift from the server; the rest keeps the board's structure with the tokens we already have.
**Alternatives:** a client copy of the maths (drift); a server round trip per slider move (slow); a shared slider component now (no second caller).
