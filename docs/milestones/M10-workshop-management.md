# M10 - Workshop management

## Goal

A small tailoring workshop runs its whole week in Tafsila: requests arrive from its own link, become orders with a number, a pattern and an appointment; the client approves the spec before cutting; every payment is recorded with its method; fitting corrections go back into the pattern; the owner sends ready WhatsApp messages, prints a client statement on A4, keeps her size charts, fabric stock, prices and professional profile, and (if decided) shares the work with her team by role. Exit: one workshop week runs end to end on staging and its e2e journey is green (#456).

M10 is a **parallel track** to M7 and M8, not a step after M9 ([ADR-410](../decisions/410-workshop-milestone.md) point 1). The issues already built for it (#407-#409, #417, #418) are in the milestone too.

## Scope

In:

- clients: phone, area, tags, list summary and filters, profile tabs, import from CSV or phone contacts;
- orders: number, garment, fabric notes, next appointment, linked pattern and measurements, stage history, list view, photos, ready size from a workshop chart;
- payments: a ledger with methods and voids, payments page, home screen;
- WhatsApp ready messages through `wa.me` links;
- reports: client statement, measurement card, workshop income, team production; printable A4; numbered log;
- workshop size charts with auto-grade;
- workshop profile, settings and portfolio; public request link and incoming requests;
- client approval link; fit corrections into a new pattern version; pricing from real cost; fabric stock;
- team members, roles, invitations and activity log (**if Merna says yes on #442**).

Out:

- `Capacity` planning and "what a leftover can still make" (FR-WS-26, FR-WS-27, priority C);
- the marketplace (publishing the profile to other users), automatic face blurring;
- WhatsApp Business API, any payment gateway for workshop money (ADR-410 points 5, 6);
- multi-size pattern grading for manufacturers (SRS §1.2), new garment geometry;
- stage 2 of the brand (indigo as the default for the whole app, ADR-407);
- re-planning screens that already exist (pattern library, tools, generate pattern, PDF, measurements).

## SRS IDs

FR-WS-01 to FR-WS-30 (SRS §4.17; FR-WS-26 and FR-WS-27 are priority C, no issue), with FR-ORD-01..05, FR-MEAS-01, -03, -04, -05, FR-CHAT-05, NFR-04 (public routes rate limited), NFR-05 (privacy of client data), SRS §7 (new tables) and §8 (new routes).

## Board map

Every kept board, its requirement and its issue. "Built" means already in `main`.

| Board                             | FR                        | Issue(s)                     |
| --------------------------------- | ------------------------- | ---------------------------- |
| `Main`, `Sidebar`, `Components`   | (theme)                   | built: #407, #408            |
| `Home`                            | FR-WS-10                  | built #448                   |
| `Orders`                          | FR-ORD-02, FR-WS-05, -06  | built #418; #433, #455       |
| `OrderDetail`                     | FR-WS-05, -06, -08        | built #418; #433, #436, #447 |
| `NewOrder`                        | FR-WS-05, -07             | built #418; #433, #443       |
| `StageChange`                     | FR-ORD-03, FR-WS-06       | built #418; #427             |
| `RecordPayment`                   | FR-WS-08                  | built #418, #447; #430       |
| `Clients`                         | FR-WS-01, -02             | built #409; #425, #437       |
| `ClientProfile`                   | FR-WS-03                  | #437                         |
| `NewClient`                       | FR-WS-01                  | built #409; #437             |
| `ImportContacts`                  | FR-WS-04                  | #429                         |
| `WhatsApp`                        | FR-WS-11                  | #426, #434                   |
| `Payments`                        | FR-WS-09                  | built #438, #447             |
| `Reports`                         | FR-WS-12                  | #449, #454                   |
| `ReportPrint`                     | FR-WS-13                  | #454                         |
| `SizeCharts`, `NewSizeChart`      | FR-WS-14                  | #428, #435                   |
| `AutoGrade`                       | FR-WS-15                  | #428, #435                   |
| `Profile`                         | FR-WS-16                  | #431, #439                   |
| `PortfolioPick`                   | FR-WS-17                  | #436, #439                   |
| `IncomingRequests`                | FR-WS-18, -19             | #441, #450                   |
| `Team`                            | FR-WS-28, -30             | #442, #455                   |
| `InviteMember`                    | FR-WS-29                  | #451, #455                   |
| `ClientApproval` (proposal, kept) | FR-WS-20                  | #444, #452                   |
| `FitCorrections` (proposal, kept) | FR-WS-21, -22             | #445                         |
| `Pricing` (proposal, kept)        | FR-WS-23, -24             | #446, #453                   |
| `FabricStock` (proposal, kept)    | FR-WS-25 (FR-WS-26 later) | #432, #440                   |

### Boards not planned here, with the reason

| Board                                               | Reason                                                                                                                                                                                                                                                                                                                  |
| --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Capacity` (proposal)                               | **Dropped.** Needs hours per garment and per member, which nobody records yet; estimates would be invented. Revisit when the stage history (#427) has a few months of real dates (FR-WS-27, priority C).                                                                                                                |
| `Logos`                                             | Identity proposals, not a screen; the logo is part of the open product-name decision.                                                                                                                                                                                                                                   |
| `Library`, `NewPattern`, `PhotoToPattern`           | The designs list and the new-pattern panel are in the workshop shell and look (#504, ADR-504); the photo upload, analysing and review are in the workshop look (#505, ADR-505) and the generate dialog is #506; linking a pattern to an order is in #433.                                                               |
| `GeneratePattern`, `Measurements`, `NewMeasurement` | `GeneratePattern` is the dialog on a measurement set (#506, ADR-506); `Measurements` and `NewMeasurement` are the existing measurement and save-version flows (M1, M3); the mannequin layout is a later visual issue. A pattern for trousers or abaya (shown in the sample data) is not drawn by the engine (SRS §1.2). |
| `PrintPDF`                                          | The existing PDF export (M4).                                                                                                                                                                                                                                                                                           |
| `Tools`                                             | A list of links to existing tools; added to the sidebar by the screens that need it. Its "pattern editor" card (move points freely) is **dropped**: geometry comes only from the engine (ADR-002). Its 3D card is `Post-launch`.                                                                                        |

## Data model and RLS sketch

All new tables have `owner_id` (= the workshop's owner account), same-owner composite foreign keys and RLS through `owner_id = any (((select private.workshop_owner_ids('<permission>'))::uuid[]))`, with `private.workshop_can(owner_id, '<permission>')` as its boolean form (#424, ADR-410 point 4, ADR-424). Money is in piastres.

| Table (issue)                                       | Key columns                                                                                                                                                               | Permission                    |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| `clients` + (#425)                                  | `phone` (normalised, unique per workshop), `area`, `tags`                                                                                                                 | `clients.*`                   |
| `orders` + (#427, #436)                             | `number` (from 1001), `garment_type`, `fabric_note`, `lining_note`, `next_appointment_at/kind`, `design_id?`, `pattern_version_id?`, `measurement_set_id?`, `photo_paths` | `orders`                      |
| `order_events` (#427)                               | `order_id`, `kind`, `from_stage`, `to_stage`, `actor_id`, `data`, `at`; append-only                                                                                       | `orders`                      |
| `order_payments` (#430)                             | `order_id`, `amount_piastres`, `method`, `paid_on`, `received_by`, `note`, `voided_at/reason/by`; no delete; `orders.paid_piastres` = live sum                            | `money`                       |
| `size_charts` + (#428)                              | `labelling`, `base_size`, `edited`                                                                                                                                        | `clients.*`                   |
| `workshop_profiles` (#431)                          | `slug`, `display_name`, `phone`, `area`, `address`, `bio`, `specialties`, price range, lead time, `request_link_enabled`, `hourly_rate_piastres`, `overhead_percent`      | `profile`                     |
| `portfolio_items` (#439)                            | `photo_path`, `order_id?`, `caption`, `position`; no client name                                                                                                          | `profile`                     |
| `stock_items`, `stock_movements` (#432)             | kind, name, colour, width, unit, quantity, cost, location, low_at; movements append-only                                                                                  | `stock` (+ `money` for costs) |
| `incoming_requests` (#441)                          | name, phone, piece, note, needed_by, measurements?, `photo_paths`, status, `order_id?`, `expires_at`; written only through a `private` function                           | `requests`                    |
| `order_approvals` (#444)                            | `order_id`, `token_hash`, `snapshot`, status, note, `expires_at`; read by token through the API only                                                                      | `orders`                      |
| `fit_corrections` (#445)                            | `order_id`, `measurement_key`, `delta_mm`, note, photos, `applied_version_id?`; `measurement_sets.source`                                                                 | `orders`, `patterns`          |
| `order_quotes`, `price_templates` (#446)            | lines, `margin_percent`, suggested and final price                                                                                                                        | `money`                       |
| `workshop_reports` (#449)                           | `number` (`YYYY/NNN`), kind, client, period, include, `sent_via`                                                                                                          | `reports` (+ `money`)         |
| `workshop_members`, `workshop_invites` (#442, #451) | member, role, joined; invite token hash, expiry, used, revoked; `orders.assignee_id`                                                                                      | `team`                        |

Private buckets: `order-photos`, `request-photos`, `portfolio` (and fitting photos under `order-photos`), signed URLs only, images scaled to 1600 px in the browser (ADR-410 point 9). Public pages never get a table grant for `anon` (ADR-410 point 7).

## API list

| Method                   | Path                                                                                                    | Issue      |
| ------------------------ | ------------------------------------------------------------------------------------------------------- | ---------- |
| GET, POST, PATCH         | `/api/clients` (phone, area, tags, `filter`, summary)                                                   | #425       |
| POST                     | `/api/clients/import`                                                                                   | #429       |
| GET, POST, PATCH         | `/api/orders` (new fields, `q`, `appointmentOn`, list paging); GET `/api/orders/:id/events`             | #427       |
| POST, GET, DELETE        | `/api/orders/:id/photos`                                                                                | #436       |
| POST, GET                | `/api/orders/:id/payments`; POST `/api/order-payments/:id/void`                                         | #430       |
| GET                      | `/api/order-payments`, `/api/order-payments/summary`, `/api/order-payments/outstanding`                 | #438       |
| GET                      | `/api/workshop/home`                                                                                    | #448       |
| POST, GET                | `/api/reports/preview`, `/api/reports`, `/api/reports/:id`                                              | #449       |
| GET, POST, PUT, DELETE   | `/api/size-charts`, `/api/size-charts/:id`, `/api/size-charts/:id/grade`, `/api/size-charts/:id/export` | #428       |
| POST                     | `/api/measurements/from-chart`                                                                          | #443       |
| GET, PUT                 | `/api/workshop/profile`, `/api/workshop/profile/stats`                                                  | #431       |
| GET, POST, DELETE        | `/api/workshop/portfolio`                                                                               | #439       |
| GET (public)             | `/api/public/workshops/:slug`                                                                           | #431       |
| POST (public)            | `/api/public/workshops/:slug/requests`                                                                  | #441       |
| GET, POST                | `/api/requests`, `/api/requests/:id/accept`, `/api/requests/:id/decline`                                | #450       |
| POST                     | `/api/orders/:id/approval`                                                                              | #444       |
| GET, POST (public)       | `/api/public/approvals/:token`, `.../approve`, `.../note`                                               | #444       |
| GET, POST                | `/api/orders/:id/fit-corrections`, `.../apply`; GET `/api/clients/:id/correction-hints`                 | #445       |
| GET, PUT, POST, DELETE   | `/api/orders/:id/quote`, `.../quote/apply`, `/api/price-templates`, `/api/orders/:id/similar-prices`    | #446       |
| GET, POST, PATCH, DELETE | `/api/stock`, `/api/stock/:id`, `/api/stock/:id/movements`, `/api/stock/summary`                        | #432       |
| GET, POST, PATCH, DELETE | `/api/team`, `/api/team/invites`, `/api/team/join`, `/api/team/:memberId`; `/api/me` adds `workshop`    | #442, #451 |

## Deliverables

- `supabase/`: migrations and pgTAP for every table above; `private.workshop_can` (#424).
- `packages/utils`: phone normalising, WhatsApp templates and links (#426), chart grading (#428), quote maths (#446).
- `packages/api`: routes and services per the API list, OpenAPI, Postman, tutorials, seed data for one workshop.
- `apps/web`: home, payments, reports and print page, size charts, profile, stock, team, request and approval pages, fitting screen, pricing screen, client profile tabs, order additions.
- `docs/test-cases/ui/m10-exit.md` (#456).

## Exit criteria

#456: on staging, a request from the link becomes an order, the client approves, the deposit is recorded with its method, a fitting correction makes a new pattern version, the order is delivered and paid in full, the client statement is printed and sent, and home and payments show the right numbers; the team step (a cutter sees no money) is dropped from the exit because the team is post-launch (ADR-442). The case is `docs/test-cases/ui/m10-exit.md`. The same journey runs as an e2e test on CI.

## Dependencies

- Built: theme and shell (#407, #408), clients screens (#409), orders API and screens (#417, #418, ADR-417). Product parts used: clients and measurements (M1), designs and the save-version path (M3, ADR-245), fabric calculation (M5), plan limits (M7, [ADR-535](../decisions/535-workshop-subscriptions.md); none is enforced yet).
- Inside M10 every issue lists "Depends on #N". Critical paths:
  - #424 access helper → #427 order details → #430 payments ledger → #438 payments read API → #449 reports API → #454 reports screen → #455 team screens → #456 exit;
  - #427 → #436 order photos → #441 request link → #450 requests review;
  - #427 → #433 orders UI → #445 fit corrections;
  - #430 → #442 team (after the decision) → #451 invites → #455.
- Public pages (#441, #444) need the security subagent review; the request link stays off in production until the M8 legal pages.

## Decisions

[ADR-410](../decisions/410-workshop-milestone.md): parallel milestone; board verdicts; one access function with a fixed role matrix; workshop money recorded, never moved; WhatsApp through `wa.me` links; public links with tokens, limits and 30-day retention; no automatic face blur; photos scaled for the free tier; everything free during M10; CSV, not `.xlsx`; corrections change measurements, not points.

**Open, needs Merna:**

- **#442:** should a workshop be shared by several accounts with roles before launch? (costly to undo once members hold data)
- **#456:** which workshop features need a paid plan: answered by the tool table of [ADR-535](../decisions/535-workshop-subscriptions.md) (#535); prices, limits and the start date are still open (#567)

## Merna's tasks

- Answer #442 and #456.
- Review the Arabic texts of the WhatsApp templates (#426), the request page (#441) and the approval page (#444): they are read by her clients, not by her.
- Run the exit case on staging (#456).

## Risks

- **Public pages take data from strangers** (#441, #444): rate limits, no table grants for `anon`, hashed tokens, 30-day deletion, security review, and the request link off in production until the privacy policy is live.
- **Money hidden by role** (#442): a screen-only check would leak prices through PostgREST; pgTAP tests each role against each table.
- **Free storage (1 GB)**: photos scaled in the browser, deleted with their order or request; watch the bucket size on the Supabase dashboard.
- **Paid-sum drift**: `paid_piastres` is kept by the database from the ledger in the same transaction; a parallel-payment test guards it.
- **Scope**: 33 issues. If time runs short, cut in this order: #429 import (P3), the proposals (#432/#440 stock, #446/#453 pricing, #444/#452 approval), then the team (#442, #451, #455).

## Issues

| Issue | Title                                                                               | Wave |
| ----- | ----------------------------------------------------------------------------------- | ---- |
| #424  | Workshop access helper for row level security                                       | 1    |
| #425  | Client phone, area and tags, with a list summary and filters (API)                  | 1    |
| #426  | WhatsApp ready messages: templates and wa.me links (shared package)                 | 1    |
| #427  | Order details and stage history: number, garment, appointment, linked pattern (API) | 2    |
| #428  | Workshop size charts and auto-grade (API)                                           | 2    |
| #429  | Import clients from a CSV file or phone contacts                                    | 2    |
| #430  | Order payments ledger with methods and voids (DB + API)                             | 3    |
| #431  | Workshop profile and settings (API)                                                 | 3    |
| #432  | Fabric stock: items, purchases and use on an order (API)                            | 3    |
| #433  | Orders: new fields, list view, stage dates and linked pattern (UI)                  | 3    |
| #434  | Send a WhatsApp message from an order, a late payment or a client (UI)              | 3    |
| #435  | Size charts screens: list, new chart, auto-grade, CSV (UI)                          | 3    |
| #436  | Order photos: upload and show on the order                                          | 3    |
| #437  | Clients list columns and filters, and the client profile tabs (UI)                  | 4    |
| #438  | Payments list, period summary and outstanding by client (API)                       | 4    |
| #439  | Profile and portfolio screens (UI)                                                  | 4    |
| #440  | Fabric stock screen and use on an order (UI)                                        | 4    |
| #441  | Public request link: workshop page and request form (no account)                    | 4    |
| #442  | Workshop team: members, roles and database access by role (`needs:decision`)        | 4    |
| #443  | Ready size from a workshop chart for an order                                       | 4    |
| #444  | Client approval: spec snapshot, link and the client's page                          | 4    |
| #445  | Fit corrections: record at the fitting and apply to the pattern                     | 4    |
| #446  | Pricing API: cost build-up, margin, templates and price history                     | 4    |
| #447  | Payments page and payment history on the order (UI)                                 | 5    |
| #448  | Workshop home: money, orders by stage, today's appointments, late payments          | 5    |
| #449  | Reports API: client statement, measurement card, workshop income, numbering and log | 5    |
| #450  | Incoming requests: review, accept into an order, decline                            | 5    |
| #451  | Team invitations: link, WhatsApp invite and join page                               | 5    |
| #452  | Client approval: order screen, timeline and change requests (UI)                    | 5    |
| #453  | Pricing screen for an order (UI)                                                    | 5    |
| #454  | Reports screen and printable A4 report                                              | 6    |
| #455  | Team screens, activity log, assignee and team production report (UI)                | 7    |
| #456  | M10 exit check: a workshop week on staging (`needs:decision`)                       | 8    |

Waves are the order the dependencies allow; `/plan-wave M10` plans every issue whose dependencies are closed. #442 and everything after it on the team path wait for Merna's answer; if it is "no", #442, #451 and #455 move to `Post-launch` and #456 drops the team step.
