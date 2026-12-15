# Plan #426 · WhatsApp ready messages: templates and wa.me links

Plan comment: [issue #426](https://github.com/merna550/tafsila/issues/426#issuecomment-7732178618) (same text as below).

## Approach

Three small pieces, no network call and no new dependency (ADR-410 point 6):

1. **Link** — pure function in `packages/utils`: `buildWhatsAppLink(phone, text)` → `https://wa.me/<digits>?text=<encoded>`.
2. **Templates** — the texts live in `apps/web/messages/ar.json` and `en.json` under `whatsapp.templates.*`, rendered through next-intl, with a typed renderer in `apps/web/src/shared/whatsapp/` that refuses a missing value.
3. **File sharing** — `shareFile` in `apps/web/src/shared/whatsapp/` (Web Share API level 2, fallback download + link).

**Deviation from the issue text (decision 426, cheap to reverse):** the templates are not in `packages/utils`. `docs/design/copy.md` says every user-facing string lives in `messages/*.json` (same keys in both files, tested), and Merna reviews texts there. Every sender is a browser screen (the user presses send in WhatsApp), so nothing outside `apps/web` needs them. `shareFile` uses browser APIs, so it is web code too. `packages/utils` keeps only the pure link builder.

**Copy (also decision 426):** the issue says "Egyptian Arabic", but `copy.md` asks for simple Fusha and Western digits (NFR-06); the canvas sample ("لو حابة تغيّري") is dialect with Arabic-Indic digits. The plan follows `copy.md`; the drafts below are for Merna's review (brief: "Merna's tasks").

## Files

Create:

- `packages/utils/src/whatsapp.ts` (+ `whatsapp.test.ts`), exported from `packages/utils/src/index.ts`:
  - `buildWhatsAppLink(phone: string | null, text: string): string` — `phone` must pass `isE164Phone` (stored client numbers are E.164 after #425); `null` gives `https://wa.me/?text=…` (WhatsApp asks for the contact: used when a client has no phone). Throws `RangeError` for an invalid phone, an empty text (after trim) or text longer than `WHATSAPP_TEXT_MAX = 2000` characters. Text encoded with `encodeURIComponent`.
- `apps/web/src/shared/whatsapp/templates.ts` (+ test): `WHATSAPP_TEMPLATES` — a `const` map from kind to its placeholder names; `WhatsAppTemplate` and `WhatsAppValues<K>` types; `renderWhatsAppMessage(t, kind, values)` checks that every placeholder of the kind is a non-empty string (throws `TypeError` naming the missing key) and returns `t(kind, values)`.
- `apps/web/src/shared/whatsapp/use-whatsapp-message.ts`: hook returning `(kind, values) => { text, link(phone) }` bound to `useTranslations("whatsapp.templates")`.
- `apps/web/src/shared/whatsapp/share-file.ts` (+ test): `shareFile({ file, text, phone }): Promise<"shared" | "cancelled" | "downloaded">` — when `navigator.canShare?.({ files: [file] })` is true, `navigator.share({ files: [file], text })` (`AbortError` → `"cancelled"`); otherwise downloads the file through an object URL (revoked after the click) and opens `buildWhatsAppLink(phone, text)` with `window.open(link, "_blank", "noopener")`.
- `apps/web/src/shared/whatsapp/index.ts`.
- `apps/web/src/shared/format/format-cairo-date-time.ts` (+ test): `formatCairoDate(date, locale)` and `formatCairoTime(date, locale)` with `timeZone: "Africa/Cairo"` and the `-u-ca-gregory-nu-latn` tag of `format-relative-time.ts` (Western digits); exported from `shared/format/index.ts`.
- `docs/test-cases/ui/426-whatsapp-messages.md`, `docs/decisions/426-whatsapp-messages.md` (by the build).

Change:

- `apps/web/messages/ar.json`, `en.json`: `whatsapp.templates.*` (drafts below).
- `packages/utils/src/phone.ts`: `E164_PHONE` and `isE164Phone` — shared with #425; whichever builds first adds them, the other reuses them.
- `docs/frontend/README.md`: a short "WhatsApp messages" section (link, templates, share); `docs/SRS.md` FR-WS-11: "texts in `messages/*.json`".

## Templates (drafts for Merna)

Placeholders are strings prepared by the caller: `amount`/`remaining` with `useMoney()` (orders feature), `stage` and `role` from the existing stage/role labels, `date`/`time` with `formatCairoDate`/`formatCairoTime`, `workshop` from the profile (#431; the account name until then).

| Key                  | Arabic                                                                                                           | English                                                                                                         |
| -------------------- | ---------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `stageUpdate`        | أهلًا {client}، {piece} الآن في مرحلة {stage}. {workshop}                                                        | Hi {client}, your {piece} is now at the {stage} stage. {workshop}                                               |
| `fittingAppointment` | أهلًا {client}، موعد بروفة {piece} يوم {date} الساعة {time}. لتغيير الموعد يمكن الرد على هذه الرسالة. {workshop} | Hi {client}, your {piece} fitting is on {date} at {time}. Reply to this message to change it. {workshop}        |
| `paymentReminder`    | أهلًا {client}، نذكّركِ بأن المتبقي من حساب {piece} هو {remaining}. شكرًا لكِ. {workshop}                        | Hi {client}, a reminder that {remaining} is still due for your {piece}. Thank you. {workshop}                   |
| `paymentReceipt`     | أهلًا {client}، استلمنا {amount} لحساب {piece} يوم {date}. المتبقي: {remaining}. شكرًا لكِ. {workshop}           | Hi {client}, we received {amount} for your {piece} on {date}. Remaining: {remaining}. Thank you. {workshop}     |
| `reportSent`         | أهلًا {client}، مرفق التقرير رقم {number}. {workshop}                                                            | Hi {client}, here is report {number}. {workshop}                                                                |
| `requestAccept`      | أهلًا {client}، وصلنا طلبكِ ({piece}). السعر {amount}. هل نبدأ؟ للتأكيد يمكن الرد على هذه الرسالة. {workshop}    | Hi {client}, we got your request ({piece}). The price is {amount}. Shall we start? Reply to confirm. {workshop} |
| `requestDecline`     | أهلًا {client}، شكرًا لطلبكِ ({piece}). نعتذر، لا يمكننا تنفيذه في هذا الوقت. {workshop}                         | Hi {client}, thank you for your request ({piece}). Sorry, we cannot take it on right now. {workshop}            |
| `approvalLink`       | أهلًا {client}، هذه تفاصيل {piece} للمراجعة والموافقة قبل القص: {link} {workshop}                                | Hi {client}, please review and approve your {piece} before we cut: {link} {workshop}                            |
| `teamInvite`         | أهلًا {member}، دعوة للانضمام إلى {workshop} على تفصيلة بدور {role}. الرابط صالح 7 أيام: {link}                  | Hi {member}, you are invited to join {workshop} on Tafsila as {role}. The link works for 7 days: {link}         |

(Lines end with the workshop name as a signature, like the canvas sample.)

## Reuse

- Phone check: `isE164Phone` / `E164_PHONE` in `packages/utils/src/phone.ts` (with #425); no new phone regex.
- Money text: `useMoney()` in `apps/web/src/features/orders/model/use-money.ts`, called by the screens (shared code cannot import a feature, so the hook takes the formatted string).
- Date tag and digits: `intlTag` style of `apps/web/src/shared/format/format-relative-time.ts`; checked `formatShortDate` there: it formats in UTC with no time, so a Cairo appointment needs the new pair.
- Messages and parity test: `apps/web/messages/*.json`, `shared/i18n/messages.test.ts` (catches a key missing in one language), `shared/i18n/testing.tsx` (`MESSAGES`) for tests.
- Checked: no `wa.me` or `navigator.share` code exists in the repo (search).

## Test plan

Unit (Vitest):

- `buildWhatsAppLink("+201012345678", "أهلًا منى")` → `https://wa.me/201012345678?text=%D8%A3…`; `decodeURIComponent` of the query gives the text back. `null` phone → `https://wa.me/?text=…`. `"01012345678"` (not E.164), `"+20"`, `""` → `RangeError`. Text `"  "` → `RangeError`. A 2000-character Arabic text with `&`, `#`, `?`, `+` and new lines round-trips; 2001 characters → `RangeError`.
- Templates: for every kind × `ar`/`en`, render with a complete fixture through `createTranslator` and `MESSAGES`: the output contains every value and no `{`, `undefined` or `NaN`. For every kind and every placeholder, removing it or passing `""` throws `TypeError` naming that key. The placeholder names found in each ICU string equal `WHATSAPP_TEMPLATES[kind]` in both languages (keeps JSON and types in step).
- `formatCairoDate`/`formatCairoTime`: `2026-12-15T21:30:00Z` is `15 Dec`/`23:30` in Cairo (UTC+2) and the Arabic output has Western digits.
- `shareFile` (jsdom): `canShare` true → `share` called with the file and text, returns `"shared"`; `share` rejects with `AbortError` → `"cancelled"`; no `canShare` → anchor `download` clicked, object URL revoked, `window.open` called with the wa.me link, returns `"downloaded"`.

No e2e here (no screen uses it yet; the dialogs come in #434). Manual test cases (draft, `docs/test-cases/ui/426-whatsapp-messages.md`):

- TC-UI-426-01: on an Android phone, a dev page link built for a test number opens WhatsApp with the Arabic text intact (line breaks, numbers).
- TC-UI-426-02: same on desktop (WhatsApp Web / desktop app).
- TC-UI-426-03: on a phone, sharing a small PDF opens the system share sheet with WhatsApp listed; on desktop the PDF downloads and WhatsApp opens with the text.

The manual cases run once the first screen uses the helpers (#434); until then they are listed as not run.

## Risks

- **Clients reading a wrong or stiff text:** Merna reviews the drafts in this plan (one of her M10 tasks); texts are only JSON, cheap to change.
- **Very long links:** the 2000-character limit keeps the URL far below browser limits (≈ 12 KB encoded Arabic).
- **Overlap with #425 on `phone.ts`:** two exports only; the second build rebases and reuses.

## Size and labels

Size **S**, `build:sonnet` right. Label `area:ui` fits (most code is `apps/web`). `needs-interactive`: no. No `needs:decision`.

## Decisions (the build writes them)

`docs/decisions/426-whatsapp-messages.md`: templates in `messages/*.json` (copy rule) rather than `packages/utils`; simple Fusha with Western digits per `copy.md`/NFR-06, not dialect; the workshop name as a signature; links take only stored E.164 numbers (normalising is #425's job), `null` opens the contact picker; 2000-character limit; `shareFile` falls back to download + link.

## Deviations

- `isE164Phone` already existed from #425, reused as is.
- `useWhatsAppMessage` passes a translator wrapper to `renderWhatsAppMessage` (typed as `WhatsAppTranslator`) so the renderer is testable without React.
