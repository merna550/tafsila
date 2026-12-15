---
date: "2026-12-15"
issue: "#424"
title: "One function decides workshop access"
---

Workshop tables no longer test `auth.uid()` themselves: policies ask `private.workshop_owner_ids(permission)` once per statement, so adding team members later changes one function. A `security definer` function is never inlined, which is why the policy calls it in a sub-select and not per row.

Read: [RLS](../glossary.md#rls)
