# ADR-410 · 2026-12-15 · Workshop management milestone (M10): scope, access model, money records, public links

## Context

The workshop canvas (`docs/design/workshop-canvas/`, 39 boards) covers running a tailoring business. The theme, shell, clients list, orders API and orders screens are built (#407-#409, #417, #418). Everything else on the canvas had no requirement and no backend. Issue #410 plans the rest: brief [`M10-workshop-management.md`](../milestones/M10-workshop-management.md), SRS §4.17 (FR-WS-01 to FR-WS-30), issues #424-#456. Merna was not present; the points below are undocumented and cheap to change before the beta. The two costly ones are asked on #442 (team) and #456 (paid plans).

## Decision

1. **Milestone.** A new GitHub milestone `M10 - Workshop management` holds the workshop work, including the issues already built (#407-#409, #417, #418). The number is only the next free one: M10 runs **in parallel** with M7 and M8, not after M9. Whatever is merged when the beta starts is in the beta. Stage 2 of the brand (indigo as the default for the whole app, ADR-407) is not part of M10.
2. **Board verdicts.** Kept: every board listed in the brief's board map. The five proposals: `FitCorrections`, `ClientApproval`, `Pricing` and `FabricStock` are kept (priority S), `Capacity` is dropped (reasons in the brief). `Logos` stays undecided identity work; `Library`, `Tools`, `GeneratePattern`, `NewPattern`, `PhotoToPattern`, `PrintPDF`, `Measurements`, `NewMeasurement` and `NewClient` are the product that already exists and are not re-planned; free point editing in the pattern editor (a `Tools` card) is dropped because geometry comes only from the engine (ADR-002).
3. **Data model.** The workshop is the owner's account: every new table has `owner_id` (= the workshop) and same-owner composite foreign keys, like `orders` (ADR-417). Money is integer piastres. History is append-only: `order_events` holds stage changes, payments, approvals, fittings and messages with who and when; it also feeds the stage dates, the activity log and on-time stats.
4. **Access goes through one function.** Every M10 policy calls `private.workshop_can(owner_id, permission)` (#424). Until the team exists it returns `owner_id = auth.uid()`. Permission names: `clients.read`, `clients.write`, `orders`, `patterns`, `money`, `reports`, `stock`, `requests`, `profile`, `team`. Role matrix for the team issue (#442), fixed in v1 (editable later):

   | Role        | Permissions                                                               |
   | ----------- | ------------------------------------------------------------------------- |
   | owner       | all                                                                       |
   | lead tailor | `clients.read`, `clients.write`, `orders`, `patterns`, `stock`            |
   | cutter      | `clients.read`, `orders`, `patterns`                                      |
   | reception   | `clients.read`, `clients.write`, `orders`, `money`, `reports`, `requests` |

   Prices and payments are hidden from roles without `money` **in the database** (a direct PostgREST query must not return them), not only on screen; #442's plan chooses between a 1:1 `order_money` table and column grants.

5. **Workshop money is a record, never a transaction.** Tafsila never receives or moves a workshop client's money and adds no gateway for it; Paymob stays for Tafsila's own billing (M7). `order_payments` stores each payment (`cash`, `instapay`, `wallet`, `bank`, `other`); `orders.paid_piastres` becomes their sum, kept by the database; a wrong payment is voided with a reason, never deleted. Routes are `/api/order-payments/*` so they are never confused with `/api/billing/payments`. **Late payment:** remaining above 0 and (the due date passed or the order is delivered). A late order (ADR-417) stays "due date passed and not delivered".
6. **WhatsApp through links only.** Messages open `https://wa.me/<number>?text=…` and the user presses send. No WhatsApp Business API (paid, needs a verified business). A link cannot attach files: on phones a PDF or photo is shared through the system share sheet (Web Share API), elsewhere the file is printed or downloaded and the text sent. No message text is stored, only that a message was opened.
7. **Public links.** Two pages work without an account: the request link `/{locale}/w/{slug}` (#441) and the approval link `/{locale}/a/{token}` (#444). Both go through `/api/public/*`, never give `anon` a table grant, are rate limited, return nothing beyond their own data, and are reviewed by the security subagent. Tokens are 128-bit random, stored as SHA-256. Requests not accepted are deleted with their photos after 30 days. The request link is **off by default** and hidden in production by a flag until the M8 privacy policy and terms are live. No captcha service: per-IP rate limit, 20 new requests per workshop per day and a honeypot field.
8. **Portfolio without automatic face blurring.** The board's "hide faces automatically" needs a face model; instead the owner confirms each photo and client names are never stored with a portfolio item or shown. The marketplace ("publish in the market") is out of M10.
9. **Storage stays on the free tier.** Order, request, fitting and portfolio photos are scaled in the browser to at most 1600 px before upload, kept in private buckets with signed URLs, and deleted with their order or request.
10. **Plans.** Every M10 feature is free for every account while M10 is built. Which features need a paid plan is a money decision asked on #456 before the beta; limits will be product data (ADR-365 point 6).
11. **Size charts.** Private workshop charts (`size_charts.owner_id`, ADR-24a "after launch") move into M10. Import and export use CSV with a UTF-8 BOM (Excel opens it), no `.xlsx` library. Charts are measurement data only: grading a pattern into many sizes for manufacturers stays out of scope (SRS §1.2). Kids and numbered sizes are allowed as data; a pattern from them still passes the engine's validation.
12. **Fit corrections change measurements, never points.** A correction is a measurement delta; applying it creates a measurement set and a new pattern version through the existing save path (free, ADR-365 point 1).
13. **Small model choices.** Order numbers start at 1001 per workshop and are never reused; an order has one next appointment (`measuring`, `fitting` or `delivery`) with a date and time; garment type is free text with suggestions (orders can be for garments the engine does not draw); stock quantities are integer centimetres or pieces; a report number is `YYYY/NNN` per workshop; the report is regenerated from data, not stored as a file; printing uses the browser (ADR-281).

## Open (`needs:decision`)

- **#442:** should a workshop be shared by several accounts with roles before launch? It changes access on every workshop table.
- **#456:** which workshop features need a paid plan, and which plan?

## Alternatives

- Put the workshop work inside M8: M8 is about launch readiness (legal, beta, production); mixing a feature track into it hides both.
- Build the team first: every later feature would wait on the costliest decision. The access helper (point 4) makes adding it late a one-function change plus the money split.
- Keep `paid_piastres` as an editable number: no history, no method, no statement.
- WhatsApp Business API: paid and needs business verification (ADR-022).
- A captcha service on the request link: another external service; limits and a honeypot are enough until abuse is seen.
- Keep `Capacity`: hours per garment and per member are recorded nowhere yet; it is planned again when the stage history has a few months of data.
