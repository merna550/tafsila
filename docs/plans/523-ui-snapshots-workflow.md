# Plan #523 · Workflow to regenerate UI visual snapshots

New `.github/workflows/ui-snapshots.yml` (workflow_dispatch only, input `branch`). Validates the input in an env var (refuses `main`, regex `^[A-Za-z0-9._/-]+$`), sets up like the `storybook` job in `quality.yml`, runs `test:visual:update` with `CI=true`, stages only `packages/ui/e2e/__snapshots__`, writes the changed list to the job summary, commits and pushes to that branch. `contents: write` on this workflow only. Docs: `docs/frontend/design-system.md` (Visual snapshots) and `docs/test-cases/ci-ui-snapshots-workflow.md`.

## Deviations

None. The workflow was not run by the agent; the first real run is the manual check (TC-INFRA-523-01).

Security audit follow-up: split into a read-only `render` job and a write `commit` job (no branch code), PNG-only staging with a mode check, `refs/heads/` checkout, default branch refused, actions pinned to SHAs.
