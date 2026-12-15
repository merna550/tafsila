# Plan #424 · Workshop access helper for row level security

Plan comment: [issue #424](https://github.com/merna550/tafsila/issues/424#issuecomment-7732177927) (same text as below).

## Approach

One migration adds the access helper in the `private` schema and rewrites the three existing owner policies (`clients`, `measurement_sets`, `orders`) to use it, with no change in behaviour. Today the helper answers "the caller is the owner"; the team issue (#442) changes only its body.

**Deviation from the issue text (decision 424, cheap to reverse):** policies do not call `workshop_can(owner_id, …)` once per row. A `security definer` function with `set search_path` is never inlined, so a per-row call hides `owner_id = auth.uid()` from the planner: every clients/orders query would scan all users' rows instead of using the `owner_id` index, and #442 could not fix that without rewriting every M10 policy again. Instead:

- `private.workshop_owner_ids(p_permission text) returns uuid[]` — the workshops the caller may act for with that permission. Today: `array[auth.uid()]` for a known permission, `'{}'` for an unknown one or no caller. `stable`, `security definer`, `set search_path = ''`.
- `private.workshop_can(p_owner_id uuid, p_permission text) returns boolean` — `p_owner_id = any(private.workshop_owner_ids(p_permission))`; for services and later checks (ADR-410 point 4 name kept).
- Policies use `owner_id = any (((select private.workshop_owner_ids('<permission>'))::uuid[]))`: the sub-select runs once per statement (init plan) and `owner_id = any($1)` uses the index.

Permission names live in one SQL array inside `workshop_owner_ids` (ADR-410 point 4): `clients.read`, `clients.write`, `orders`, `patterns`, `money`, `reports`, `stock`, `requests`, `profile`, `team`.

Policy mapping (split per command so roles can differ later):

| Table              | select         | insert / update / delete |
| ------------------ | -------------- | ------------------------ |
| `clients`          | `clients.read` | `clients.write`          |
| `measurement_sets` | `clients.read` | `clients.write`          |
| `orders`           | `orders`       | `orders`                 |

## Files

Create:

- `supabase/migrations/20261215120000_workshop_access.sql` — the two functions; `grant usage on schema private to authenticated` (policies run as the caller, who must reach the function); `revoke all … from public, anon` and `grant execute … to authenticated, api_app, service_role` on both functions; drop `clients_owner`, `measurement_sets_owner`, `orders_owner`; create `clients_select`/`clients_insert`/`clients_update`/`clients_delete` and the same for the other two tables (update has `using` and `with check`); `comment on function` for both.
- `supabase/tests/database/workshop-access.test.sql` — pgTAP below.
- `docs/decisions/424-workshop-access.md` — the decision (written by the build).
- `docs/test-cases/db/424-workshop-access.md`.

Change:

- `docs/backend/tutorials/add-migration.md` step 1: "workshop tables (ADR-410) use `owner_id = any (((select private.workshop_owner_ids('<permission>'))::uuid[]))`, never `auth.uid()` directly"; step 5 notes that `authenticated` now has usage on `private` and every new `private` function must `revoke all … from public, anon, authenticated`.
- `.claude/rules/backend/database.md`: one line with the same rule.
- `docs/SRS.md` §4.17 intro: name `workshop_owner_ids` beside `workshop_can`. `docs/milestones/M10-workshop-management.md` data-model sentence: same.

No API, OpenAPI, Postman, seed or schema change (behaviour identical). `database.types.ts`: run `pnpm db:types` (adds the two functions only if `private` is generated; otherwise no diff).

## Reuse

- Pattern of `private` functions, grants and comments: `supabase/migrations/20261014120000_admin_functions.sql` (`private.assert_admin`).
- Test helpers `pg_temp.act_as` / `pg_temp.reset`: copied in-file from `supabase/tests/database/rls.test.sql` (pgTAP files cannot import each other; every test file does the same).
- `public.is_admin()` was checked: it is a different question (site admin), not workshop access.

## Test plan

pgTAP `workshop-access.test.sql` (users A, B; one client, set and order each):

1. As A: `workshop_can(A, p)` is true for each of the 10 names (one `is()` over `unnest`).
2. As A: `workshop_can(B, 'orders')` false; `workshop_can(A, 'payments')` false; `workshop_can(A, null)` false; `workshop_owner_ids('nope')` = `'{}'`.
3. No caller (claims empty, role authenticated): `workshop_owner_ids('orders')` = `'{}'`.
4. As anon: calling `private.workshop_can` throws `42501`; `select` on clients, measurement_sets, orders throws `42501`.
5. As A: select/insert/update/delete own client, set and order succeed.
6. As B: sees 0 of A's rows in each table; update and delete of A's rows change 0 rows (checked after reset); insert of an order with `owner_id` = A throws `42501`.
7. Every policy on the three tables mentions `workshop_owner_ids` (`pg_policies.qual`/`with_check`), and none mentions `auth.uid()` directly.
8. Both functions are `security definer`, `stable`, with `search_path=""` in `proconfig`.
9. **Privilege guard:** `authenticated` can execute no other function in `private` (`has_function_privilege` count over `pg_proc` = 0). If an older function fails this (default `PUBLIC` execute), the migration revokes it from `public` and grants it explicitly to `api_app, service_role` only.

Existing: `rls.test.sql` and the API integration tests (`repositories.db.test.ts`, `routes/orders.test.ts`, `routes/clients-measurements.test.ts`) pass unchanged. `pnpm db:reset && pnpm db:test`.

Manual test cases (draft, `docs/test-cases/db/424-workshop-access.md`):

- TC-DB-424-01: as the pro user on local, the clients and orders screens show the same rows as before the migration.
- TC-DB-424-02: with the hobby user's token, `GET /api/orders/<pro order id>` answers 404.
- TC-DB-424-03: `explain` of `select * from clients` run as a user (psql, `set role authenticated` + claims) shows an init plan and an index or bitmap scan on `owner_id`, not a filter calling the function per row.

## Risks

- **Opening `private` to `authenticated`:** usage alone gives nothing, but a function created later without `revoke … from public` becomes callable by users. Test 9 fails CI on such a function, and the tutorial rule says so.
- **Behaviour change by mistake:** tests 5-6 plus the unchanged API suites.
- **Recursion when #442 reads `workshop_members` inside the helper:** the function is `security definer`, so the members table's own RLS does not recurse.

## Size and labels

Size **S** (label says XS: migration with 12 policies, a 20-assertion pgTAP file, a guard over old functions, docs). `build:sonnet` is right. `needs-interactive`: no. No `needs:decision`.

## Decisions (the build writes them)

- `docs/decisions/424-workshop-access.md`: set-returning `workshop_owner_ids` for policies (index-friendly, one call per statement) with `workshop_can` as its boolean form; per-command policies with the mapping above; `authenticated` gets usage on `private` with the privilege guard test.

## Deviations

One syntax change: the policy form is `owner_id = any (((select private.workshop_owner_ids('<permission>'))::uuid[]))`. Without the `::uuid[]` cast, Postgres reads `any ((select …))` as ANY over sub-query rows and fails with `uuid = uuid[]`; the cast keeps the single init plan. Otherwise none from the approved plan. (The plan's own deviation from the issue text, `workshop_owner_ids` for policies and `workshop_can` as its boolean form, is recorded in `docs/decisions/424-workshop-access.md`.)
