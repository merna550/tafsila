# ADR-434: WhatsApp send dialog and the `message` event

Issue #434 · FR-WS-11 · Milestone M10

## Decisions

1. One dialog (`features/whatsapp-send`) for three kinds: stage update, payment reminder, fitting appointment. Text comes from the #426 templates, the user may edit it before sending.
2. Opening WhatsApp writes an `order_events` row `kind = message` with `data = { template }`. The text is never stored (privacy of the client conversation). Written before the link opens, best effort: a failure never blocks WhatsApp. A client with no order writes nothing.
3. API: `POST /api/orders/{id}/messages { kind }` (201, the event; 404 for another workshop's order).
4. Database: users get an insert grant on `order_events` limited by an RLS policy to `message` events with `data` holding only a known `template`, `actor_id = auth.uid()` and an own workshop. Chosen over a security-definer function: no new function to guard, and the policy is testable in pgTAP. Update and delete stay closed.
5. No phone on the client: the buttons are disabled with a hint. Attaching a photo is not possible through `wa.me` (ADR-410 point 6); the render's "attach a photo" checkbox and the "PDF report" type are not built (the report kind belongs to the reports issue).
