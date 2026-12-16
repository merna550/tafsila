## Plan — #437 Clients list columns/filters and client profile tabs (UI)

**Approach.** Extend `apps/web/src/features/clients/` (ClientsScreen, ClientProfileScreen, hooks) to the canvas (`renders/Clients|ClientProfile.desktop.png`, indigo workshop theme, tokens only). Mostly web, plus one small API field.

**Files**

- API gap found by code search: `clientSummarySchema` (`packages/schemas/src/clients.ts:36`) has `ordersCount`, `lastOrder`, `balancePiastres` but **no `lastMeasuredAt`**. Add `lastMeasuredAt` (max `measurement_sets.created_at` per client) and `overdue` (balance late per ADR-410 point 5) to the list summary query in the clients repository adapter + schema + OpenAPI/Postman; filter `old_measurements` already exists (#425) — reuse its definition for the "red when old" threshold (single constant in `packages/utils`).
- `ClientsScreen.tsx` + new `components/ClientsTable.tsx` (reuse `Table`): columns phone, last order (stage dot from `order-*` tokens, reuse `OrderStageTrack` colours/`orderStageTokens` in features/orders), orders, last measured, balance pill (late colour); filter chips all / open / owes / old measurements with empty states; search by name or phone (client-side on the loaded page + `q` param already supported by #425).
- `ClientProfileScreen.tsx` split into tab components under `components/profile/`: Overview, Measurements (existing sets list reused), Orders (`useOrders(clientId)` exists), Patterns (client's linked designs via orders' links), Payments (payments from `GET /api/orders/:id/payments` per order until #438 lands `?clientId`; the payments list API is added in #438, so this tab reads orders' `paid/remaining` and links to the payments page — no new endpoint here). Header buttons: "new order for her" (opens `OrderFormDialog` with client preselected — prop exists from #433), "period report" (link disabled until #454, hidden by default).
- New-client dialog: phone, area, tags (API fields exist, #425; E.164 normalisation errors `CLIENT_PHONE_INVALID/TAKEN` shown inline).
- Messages ar/en `clients.*`; `/dev/workshop` showcase; screenshots `docs/test-cases/ui/screenshots/437/` (ar/en × desktop/mobile) compared with renders.
- Tests: component (filters, pills, red last-measured), e2e `clients-list.spec.ts` (search by phone, owes filter, new order from profile), test cases TC-CLI-437-*.

**Reuse.** `Table`, `Tabs`, `Badge`, `Dialog`, existing hooks (`use-clients`, `use-client`), `ClientsActions` (#429), `OrderFormDialog`, WhatsApp button slot (#434). Created: `ClientsTable`, profile tab components — the current list is a card list without columns (checked), so extending would bend it.
**Decisions (ADR-437).** Old-measurement threshold = 12 months (constant shared with the API filter). Balance late flag computed server-side so the list and home agree.
**Risks.** Wide table on mobile → card layout under 640px. Size M, build:sonnet; screens need Merna's eye against the renders.

## Deviations

- **Old-measurement threshold stays 180 days.** `MEASUREMENTS_STALE_DAYS = 180` and `lastMeasurementAt` already exist in `@tafsila/schemas` (#425), so no 12-month constant and no `lastMeasuredAt` field were added; only `overdue` is new on the client summary.
- **`overdue` is computed with the payment-report rule** (ADR-410 point 5: remaining above 0 and (delivered or due date passed), Cairo day), in the Supabase adapter as one `exists` subquery and in the memory adapter with `isLatePayment`.
- **Feature cycle avoided.** `clients` must not import `orders` (orders already imports clients). The order-related parts of the profile (new order for her, account, latest orders, orders tab, payments tab, WhatsApp button) are built by `clientOrderSlots(id)` in the orders feature and handed to `ClientProfileScreen` by the route as `slots`. `STAGE_STYLES`, `formatPounds` and `useMoney` moved from `features/orders` to `entities/order` so both features share them.
- **`ClientRow` and the "meta" line removed.** The list is now a table (cards under 640 px); the old row, `toClientMeta`, `ClientProfileCard` and the `clients.meta` / `profile.initialLabel` messages are deleted as dead code.
- **No "period report" button.** Its page does not exist before #454; it is left out instead of shipped disabled.
- **Notes are read only on the overview** (the render shows an editable box); editing stays in the "Edit details" dialog.
- **Payments tab** lists price, paid and remaining per order with a link to the order (no payments endpoint per client until #438's list is wired); no new endpoint.
- **Search stays server side** (`q` already matches name and phone), so there is no client-side filtering.
