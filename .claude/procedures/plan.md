# Plan procedure

Run by the `planner-*` subagents that `/plan` delegates to (issue #40). Follow docs/WORKFLOW.md.
Start from `docs/CONTEXT_MAP.md` and use the `code-search` subagent instead of opening many files. Use `gh` for GitHub; when `gh` is missing (some cloud sessions), use the GitHub MCP tools.

1. Read the issue, CLAUDE.md, the linked SRS sections, and the decisions for the same areas (`docs/DECISIONS.md`, `docs/decisions/`). Read only the code files you need.
   **Reuse inventory — do this before you call anything new.** For every component, hook, helper, endpoint, table or type the issue needs, find what already does the job: `packages/ui/src/index.ts` and `docs/frontend/design-system.md` ("Which component for what") for UI, `packages/utils`, `packages/schemas`, and the existing `services/` and `routes/` for the rest. Ask `code-search`; never decide from memory that something does not exist. Listing a file as "create" when an equivalent exists is how duplication enters this repo, and `jscpd` will not catch it because the second version is written differently.
2. Post ONE plan comment on the issue:
   - Approach (short), files to create/change (the build reads only these and its `docs/CONTEXT_MAP.md` row), data/schema/migration changes, API contract changes.
   - **Reuse:** what each part is built from, by name and path. Every "create" entry carries one line naming the existing thing you checked and why it does not fit. Prefer extending the shared thing over copying it — unless extending would bend it out of shape, and then say that.
   - Test plan: unit / property / e2e / visual cases with concrete inputs, plus a draft list of manual test cases (IDs TC-<AREA>-<N>-xx).
   - Docs to update. Risks and how they are handled. Estimated size (adjust label if wrong).
   - Re-check build:* label; change it if the plan shows a different difficulty.
   - Run `node scripts/needs-interactive.mjs <files to create/change>`; on `yes`, add `needs:interactive` (the dispatcher never builds it; say so in the plan).
3. If the plan requires a costly or irreversible decision not in the docs, add `needs:decision` and ask ONE precise question in the comment; otherwise decide, and list the decision; the build writes it as `docs/decisions/<issue>-<slug>.md`.
4. The plan lives on the issue only. Do not create `docs/plans/<N>-<slug>.md`, a branch or a PR: the build copies the approved comment into its own PR.
5. Set status: `status:plan-review` if plan:opus or size:L, else `status:ready`. The label moves the board card (`board-sync.yml`); plan-review stays in Backlog until Merna approves.
6. Return a summary for Merna in Arabic (max 4 lines): the plan comment link and what is needed from her, if anything. Approval is the label `status:ready`, set by Merna.
