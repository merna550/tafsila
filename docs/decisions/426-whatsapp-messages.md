# ADR-426 · 2026-12-15 · WhatsApp message templates and links

**Context:** The workshop sends ready messages through WhatsApp (FR-WS-11, ADR-410 point 6, issue #426). No Business API, no new dependency.
**Decision:**

1. The templates live in `apps/web/messages/*.json` (`whatsapp.templates`), not in `packages/utils`: `docs/design/copy.md` keeps every user-facing string there and every sender is a browser screen. `packages/utils` keeps only the pure link builder.
2. The wording is simple Fusha with Western digits (`copy.md`, NFR-06), not Egyptian dialect as the issue text said. Merna reviews the Arabic.
3. Each text ends with the workshop name as a signature.
4. `buildWhatsAppLink` takes only a stored E.164 number (normalising is #425's job); `null` opens WhatsApp's contact picker; it throws `RangeError` for a bad phone, a blank text or a text over 2000 characters.
5. `shareFile` uses the Web Share API with files, and falls back to a download plus the link.
6. Dates and times in messages use Cairo time (`formatCairoDate`, `formatCairoTime`).
