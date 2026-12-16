## Plan — #433 Orders UI: new fields, list view, stage dates, linked pattern

**Approach.** Extend the existing orders feature (`apps/web/src/features/orders/`); no new feature folder. Data already exists (#425/#427: garment, appointment, links, `order_events`, `GET /api/orders/{id}/events`). Build against the indigo workshop theme with tokens only; compare with `docs/design/workshop-canvas/renders/Orders|NewOrder|OrderDetail.desktop.png`.

**Files**

- `components/OrderFormDialog.tsx` (extend): garment type (suggestions datalist from a constant list in messages), short name, "pattern from my library" (pick design → version; `useDesigns` + `useVersions` from `features/pattern-versions`) or "later", measurements (client's newest set default via `useMeasurementSets(clientId)`, pick another), price, deposit now ("remaining after deposit" derived), fitting date, delivery date, fabric/notes. Deposit is sent as the opening payment through `createOrder` (API already supports it).
- `components/OrdersBoard.tsx` + `OrderCard.tsx`: show `#number`; new `OrdersListView.tsx` (reuse `Table` from `packages/ui/src/table.tsx`) with search by number/client/piece; board/list toggle (`Tabs`) persisted in the URL `?view=list`.
- `components/OrderStageTrack.tsx` (extend): dates per stage from `useOrderEvents(id)` (new hook in `hooks/use-order-events.ts`, `apiRequest` + `orderEventSchema`).
- New `components/OrderPieceCard.tsx`, `OrderPatternCard.tsx` (links to existing `/designs/[id]/pattern`, print PDF and `/projector` routes with the version), `OrderClientCard.tsx` (phone, "measurements used"). Order page composes them (`app/[locale]/(dashboard)/orders/[id]/page.tsx`).
- `apps/web/messages/{ar,en}.json` under `orders.*` (Arabic per `docs/design/copy.md`, Western digits, dates via `formatCairoDate`).
- Dev page `/dev/workshop` section for the new cards; Storybook stories if the existing orders cards have them.
- e2e `apps/web/e2e/orders-details.spec.ts` (using `e2e/support/app.ts` seeding): create with linked version → open pattern from order; move stage → date on track; list search by number and client.
- Test cases `docs/test-cases/ui/orders-details.md` + screenshots `docs/test-cases/ui/screenshots/433/` (ar/en × desktop/mobile).

**Reuse.** `Dialog`, `Sheet`, `Table`, `Tabs`, `Badge`, `Select` from `packages/ui`; `useOrders`/`useOrder`; `formatCairoDate`; version/design hooks; `StageChangeDialog`. Created: `OrdersListView`, three cards, `useOrderEvents` — no equivalents (cards in `features/orders` show only title/price; checked).
**Decisions (ADR-433).** The list view has no server paging for now (board loads 100; client-side filter) — revisit when the reports issue needs it. "From a photo" is a link to the existing upload page. Garment suggestions are a static list, not a table.

**Tests.** Component tests: remaining-after-deposit, toggle, track dates (events fixture), search. e2e as above. Visual: snapshots of order page ar/en. Manual TCs TC-ORD-433-01..05.
**Risks.** Ar RTL table alignment; stage dates missing for old orders → show "—". Size M, build:sonnet. Final visual check against renders needs Merna. needs-interactive: run script on files; expected no.

## Deviations

- **Dev routes instead of component sample pages.** The screenshots come from the real `OrdersScreen` / `OrderDetailScreen` in dev-only routes (`/dev/workshop/orders/live`, `/dev/workshop/orders/[id]`) with the API mocked by Playwright, so no sample-data copy of the screens exists (search before create).
- **`OrderDetailBody` extracted** to compose the cards (the screen stays under the function-size rule).
- **Version number from `useVersions`**, not `useVersion`: the list item is light and carries `versionNo`; `useVersions` gained an `enabled` guard for an empty design id (the form's picker needs it too).
- **Brand scope on `<body>`:** `WorkshopShell` sets `data-brand="workshop"` on `<body>` while mounted, because drawers, dialogs and select menus render in a portal outside the frame and came out teal.
- **`Sheet` got `width="wide"`** and `ModalFrame`'s footer is sticky (a long form keeps its buttons and the "remaining after deposit" line in view).
- **"Print PDF" links to the version page** (it holds the existing export button); there is no print route to link to. No pattern thumbnail on the pattern card (the preview needs the engine worker): a follow-up if Merna wants it.
- **Assignee ("responsible") field and block are not built** (out of scope: team UI issue).
- **Tests:** component tests + model unit tests; the e2e `orders-details.spec.ts` runs on CI (no Docker here).
