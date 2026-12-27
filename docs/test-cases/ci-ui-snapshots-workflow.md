# Test cases — ui-snapshots workflow

| Field        | Value                |
| ------------ | -------------------- |
| Issue        | #523                 |
| SRS          | None (tooling)       |
| Area         | infra                |
| Last updated | 2026-12-27 (by #523) |

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID              | Title                      | Priority | Preconditions           | Steps                                                 | Expected result                                                               | Automated by | dev | staging |
| --------------- | -------------------------- | -------- | ----------------------- | ----------------------------------------------------- | ----------------------------------------------------------------------------- | ------------ | --- | ------- |
| TC-INFRA-523-01 | Renew snapshots            | High     | Branch with stale PNGs  | Actions, ui-snapshots, Run workflow, enter the branch | One commit touching only `packages/ui/e2e/__snapshots__/`; summary lists PNGs | Manual       | ⬜  | ⬜      |
| TC-INFRA-523-02 | Refuses main               | High     | None                    | Run workflow with `main`                              | Job fails at validation, nothing pushed                                       | Manual       | ⬜  | ⬜      |
| TC-INFRA-523-03 | Rejects unsafe name        | High     | None                    | Run workflow with `a;b` or `x y`                      | Job fails at validation                                                       | Manual       | ⬜  | ⬜      |
| TC-INFRA-523-04 | No changes                 | Medium   | Snapshots already fresh | Run workflow on that branch                           | No commit; summary says "No snapshot changed."                                | Manual       | ⬜  | ⬜      |
| TC-INFRA-523-05 | Follow-up commit starts CI | Medium   | After case 01           | Push any real commit                                  | PR checks run (the bot push alone does not start them)                        | Manual       | ⬜  | ⬜      |
