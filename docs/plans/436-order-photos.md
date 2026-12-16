## Plan — #436 Order photos (API + UI)

**Approach.** Same pattern as design photos: private bucket, signed upload URLs, signed read URLs, owner-only storage policies. Photos paths live in `orders.photo_paths` (max 6).

**Files**

- `supabase/migrations/<ts>_order_photos.sql`: `orders.photo_paths text[] not null default '{}'` with `cardinality <= 6`; bucket `order-photos` (private, 10 MB, jpeg/png/webp) and `storage.objects` policies mirrored from `20261101120000_design_photos_ai_usage.sql`, scoped to `<ownerId>/<orderId>/…`; trigger on order delete removes objects (`storage.objects` delete in a `security definer` function), as design photos do on design delete (check `user-files-remover` port for the account-removal path and add the bucket to it).
- `packages/schemas/src/order.ts`: `photoPaths` on `orderSchema` (read), `orderPhotoUploadSchema`.
- API: extend `ports/photo-storage.ts` use through a parametrised bucket (do not copy the adapter: add a `bucket` argument or a second instance built from the same factory in `container.ts`); `services/order-photos.ts`, routes `POST /api/orders/:id/photos` (returns signed upload URL + path), `GET` (signed read URLs, 5 min), `DELETE /api/orders/:id/photos/:n`. Errors: `ORDER_PHOTO_LIMIT` 409, `ORDER_PHOTO_NOT_FOUND` 404.
- Web: `shared/image-prepare/prepare-image.ts` already scales; confirm max side param and use 1600 px (add param + unit test); `features/orders/components/OrderPhotosStrip.tsx` (add/remove), `hooks/use-order-photos.ts`, upload through `shared/api/upload-file.ts`.
- OpenAPI, Postman, tutorial, SRS, test cases `TC-ORD-436-*`, screenshots `.../436/`, errors.md.

**Reuse.** Design-photo storage port/adapter/bucket policies, `upload-file.ts`, `prepare-image.ts` (scaling), `useToast`. Created: `OrderPhotosStrip`, order-photo service/routes — no order-level photos exist (checked).
**Decisions (ADR-436).** Photo index `n` is positional and renumbered on delete (path stays unique via a per-order counter in filename `<n>` assigned from max+1; DELETE addresses the array position). Stored size limit 10 MB after scaling is far larger than needed; scaled images are typically < 500 KB.
**Tests.** Unit: scaling helper (aspect kept, ≤1600, small images untouched). Route integration (limit, other owner 404, delete removes object via fake storage). pgTAP: bucket policy denies other owner; cleanup on order delete (policy-level only; storage deletion verified in integration with fake). e2e: add photo, see it, remove it.
**Risks.** Unverified in code: 5-min signed read TTL and account-removal cleanup — the build must check `photo-storage` adapter and `user-files-remover` and add the new bucket. Size S→M possible; keep M if cleanup needs work. build:sonnet, needs-interactive no.

## Deviations

- **No `photoPaths` on `orderSchema`.** The order read shape stays as it is; the paths are read and written through two repository methods (`getPhotoPaths`, `setPhotoPaths`, like designs) so no order fixture, mapper or OpenAPI example changes. The photo list comes from `GET /api/orders/{id}/photos`.
- **No delete trigger on `orders`.** Storage refuses `delete from storage.objects` in SQL, so `deleteOrder` removes the folder through the Storage API first (like `deleteDesign`). A storage failure leaves the order in place and the delete can be repeated.
- **`removeDesign` renamed `removeFolder`** on `PhotoStorage` (it removes `<userId>/<id>/`, a design or an order), and `createSupabasePhotoStorage` takes the bucket name; a second instance (`orderPhotoStorage`) is built in `container.ts`. No adapter was copied.
- **Storage policies use `private.workshop_owner_ids('orders')`** (rule in `.claude/rules/backend/database.md`) and also require the folder owner to be the order's owner, instead of `auth.uid()` as in the design bucket.
- **Paths read from the order are filtered** to `<ownerId>/<orderId>/<file>` before signing (`ownOrderPhotoPaths`): the table grant lets a signed-in user write any text into `photo_paths`, and the API signs with the service role, so a hand-written path to another user's object must never be signed.
- **Scaling helper not changed.** `shared/image-prepare` already scales to 1600 px (`MAX_EDGE_PX`, tested in `prepare-image.test.ts`); the order strip reuses `preparePhoto`.
- **Verified in code (plan flagged them unverified):** the signed read lifetime is `PHOTO_READ_URL_SECONDS = 300` (5 minutes, `services/list-photos.ts`, reused); account removal lists every bucket in `STORAGE_BUCKETS`, so `order-photos` was added there and to `supabase/config.toml` (a test keeps the two equal) and the remover test covers it.
- **Photo index is the array position** (0-based), the `n` of `DELETE /orders/{id}/photos/{n}`; file names use a per-order counter (largest used + 1) so a name is never reused.
- **Upload failure rolls back** the recorded path (the browser calls DELETE) so the order does not keep an empty place that counts against the limit of 6.
- **Presentational card plus a container.** `components/OrderPhotosCard` takes props only (dependency-cruiser rule `ui-layer-is-presentational`); `OrderPhotosSection.tsx` wires the hooks and is passed to `OrderDetailBody` as a `photos` slot. The plan's `hooks/use-order-photos.ts` stays; `use-order-photo-actions.ts` was added for the add and remove flow.
