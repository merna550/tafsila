# Plan — #434 WhatsApp message dialog from order, late payment, client

_Approved plan comment, copied here (issue #434)._

**Approach.** One dialog component `SendWhatsAppDialog` built on the #426 helpers (`apps/web/src/shared/whatsapp`: templates, `use-whatsapp-message`, `share-file`; `buildWhatsAppLink` in `@tafsila/utils`). Entry points just open it with a context.

**Files**

- `apps/web/src/features/whatsapp-send/` (new feature folder, one component + container per layering rules): `SendWhatsAppDialog.tsx` (type select: stage update / payment reminder / fitting appointment; editable textarea prefilled from `whatsapp.templates.*`; live preview bubble; buttons "open in WhatsApp" and "copy"; disabled with hint when no phone), `use-send-whatsapp.ts` (opens link, records the event).
- Entry points: order page button "send update" (`features/orders`), client page button (`features/clients`), a reusable `LateDuePaymentAction` exported for home/payments pages (they import it later).
- Event: `POST /api/orders/:id/events` is not present. **API addition (small):** `POST /api/orders/:id/messages { kind }` inserts an `order_events` row `message` (kind only, never text) — route in `routes/orders.ts`, service method, schema `orderMessageInputSchema`, OpenAPI/Postman, errors none new. Client page (no order) writes nothing.
- Messages: dialog labels in ar/en; templates already exist.
- Tests: component tests per type (Arabic and English fill name/piece/amount/time; no phone → disabled), e2e `whatsapp-send.spec.ts` checking the opened URL (`page.waitForEvent('popup')`/`window.open` stub) and the copy button via clipboard permission. API route test: kind only stored, other owner 404. TCs TC-WA-434-01..03; screenshots in `docs/test-cases/ui/screenshots/434/`.

**Reuse.** #426 templates/hook/link builder (nothing new for text), `Dialog`, `Select`, `useToast` for "copied", `order_events` (#427). Created: dialog + message route; the only existing message code is the template library, which has no UI.
**Decisions (ADR-434).** Event is written before opening the link (best effort; failure does not block opening). Phone comes from client; E.164 already validated (#425).
**Risks.** Popup blockers: open in the click handler synchronously, write event with `keepalive`. Size S, build:sonnet, needs-interactive no.

## Deviations

- Entry points use props, not hooks, to respect layering: `whatsapp-send` takes a `WhatsAppTarget` with prepared strings; `features/orders` builds it (`use-order-whatsapp-target.ts`) and exports `LatePaymentReminder` and `ClientMessageAction`. `clients` may not import `orders` (no cycles), so the client page route composes the button through a new `actions` slot of `ClientProfileScreen`.
- The client page writes the event too: its button messages the client's latest open order, so there is an order to record. A client without an open order gets a hint instead of a button.
- The database needed a migration (`20261217120000_order_message_events.sql`): an insert grant plus an RLS policy that admits only `message` events with a known template, instead of a security-definer function.
- "Open in WhatsApp" alone is disabled without a phone; "copy" still works.
- `useProfile` is exported from the settings feature index so the dialog can read the workshop name (no workshop-profile screen exists yet; fallback is "Tafsila").
- No photo attachment checkbox and no PDF type from the render (see ADR-434).
- The event is fired first without waiting, then `window.open` runs synchronously in the click (a popup blocker needs that).
