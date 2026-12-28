# Test cases — M7 re-plan as subscriptions

| Field        | Value                                |
| ------------ | ------------------------------------ |
| Issue        | #535                                 |
| SRS          | FR-BILL-01..06, FR-ADM-01, 02 and 04 |
| Area         | docs                                 |
| Last updated | 2026-12-28 (by the PR of #535)       |

## Test data

The [M7 brief](../../milestones/M7-billing-and-admin.md), [ADR-535](../../decisions/535-workshop-subscriptions.md), the [SRS](../../SRS.md) and the open issues of milestone "M7 - Billing & admin".

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID             | Title                                  | Priority | Preconditions | Steps                                                                       | Expected result                                                                                                        | Automated by | dev | staging |
| -------------- | -------------------------------------- | -------- | ------------- | --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ------------ | --- | ------- |
| TC-BILL-535-01 | One verdict per old issue              | High     | PR branch     | Compare #365 to #383 in the brief with GitHub titles and labels             | Each has one verdict in the brief and GitHub matches                                                                   | manual only  | ⬜  | ⬜      |
| TC-BILL-535-02 | "Credit" only for the trial or history | High     | PR branch     | Search "credit" in the SRS and the brief                                    | Every hit is the trial counter, today's state until its issue is built, or history                                     | manual only  | ⬜  | ⬜      |
| TC-BILL-535-03 | No price looks decided                 | High     | PR branch     | Search "EGP" in the SRS, the brief and ADR-535                              | No amount appears as a decided price                                                                                   | manual only  | ⬜  | ⬜      |
| TC-BILL-535-04 | Every tool has an answer               | High     | PR branch     | Read the tool table of ADR-535                                              | Each tool has a state and a value for Free, Workshop, Pro and add-on                                                   | manual only  | ⬜  | ⬜      |
| TC-BILL-535-05 | No old credit plan can be built        | High     | none          | List `status:ready` issues of the milestone                                 | Only #374 and #381; neither has a credit-sales plan                                                                    | manual only  | ⬜  | ⬜      |
| TC-BILL-535-06 | SRS, brief and ADR agree               | High     | PR branch     | Read FR-BILL-01 to 03, the brief's Goal and Scope, and ADR-535 sections 1-2 | 3 free patterns for any client; free-hand drawing free; editing beyond the trial and paper conversion are paid in each | manual only  | ⬜  | ⬜      |

## Manual run log

| Date | Env | Tester | Result | Notes |
| ---- | --- | ------ | ------ | ----- |
