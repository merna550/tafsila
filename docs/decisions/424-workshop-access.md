# ADR-424 · 2026-12-15 · Workshop access goes through `workshop_owner_ids` in policies

**Context:** ADR-410 point 4 says every workshop table checks access through `private.workshop_can(owner_id, permission)` so that team members (#442) change one function. A `security definer` function with a pinned `search_path` is never inlined by Postgres, so a per-row call in a policy hides `owner_id = auth.uid()` from the planner: queries would scan all users' rows instead of using the `owner_id` index (issue #424).
**Decision:**

1. `private.workshop_owner_ids(permission) returns uuid[]` is the single place that knows who may act for which workshop (today: the caller's own id for the ten permissions of ADR-410, empty for an unknown permission or no caller). Policies use `owner_id = any (((select private.workshop_owner_ids('<permission>'))::uuid[]))`: the sub-select runs once per statement and `owner_id = any($1)` uses the index.
2. `private.workshop_can(owner_id, permission)` keeps the name from ADR-410 as the boolean form for services and later checks.
3. Policies are split per command (select, insert, update, delete) so permissions can differ later: clients and measurement sets read with `clients.read` and write with `clients.write`; orders use `orders`.
4. `authenticated` gets `usage` on schema `private` (policies run as the caller). Every other `private` function is revoked from `public, anon, authenticated` and granted to `api_app, service_role`; a pgTAP test fails if a future function is callable by users.
   **Reason:** Same behaviour today, index-friendly queries, and the team issue changes one function body.
   **Alternatives:** call `workshop_can(owner_id, …)` per row (slow, hides the index); keep `auth.uid()` in each policy (every M10 policy rewritten at #442).
