# Test cases — Pattern with these measurements

| Field        | Value                                      |
| ------------ | ------------------------------------------ |
| Issue        | #506                                       |
| SRS          | FR-MEAS-06, FR-PAT-01, FR-PAT-03, FR-WS-03 |
| Area         | ui                                         |
| Last updated | 2026-12-27 (by PR for #506)                |

## Test data

| Name    | Value                                                              |
| ------- | ------------------------------------------------------------------ |
| User    | a fresh account (the e2e creates one) or the seeded trial user     |
| Client  | "Salma Adel" with two sets: "Size M" (older) and "Size L" (newest) |
| Pattern | a dress saved once, and one more pattern that was never saved      |

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID           | Title                            | Priority | Preconditions                                 | Steps                                                                                                             | Expected result                                                                                                                        | Automated by                                                 | dev | staging |
| ------------ | -------------------------------- | -------- | --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ | --- | ------- |
| TC-UI-506-01 | From the newest set              | High     | Client with sets                              | 1. Client page, Measurements tab. 2. Press the action on the newest set. 3. Choose a dress. 4. Generate and open. | The pattern page opens with this client and the newest set; the status is "unsaved" only when something differs from the saved version | `e2e/generate-pattern.spec.ts` (older-set flow)              | ⬜  | ⬜      |
| TC-UI-506-02 | From an older set                | High     | Dress saved with the newest set               | 1. Press the action on "Size M". 2. Choose the dress, ease "loose". 3. Generate and open.                         | The URL has `setId` and `ease=loose`; the Options tab shows "Size M"; the status is "unsaved"                                          | `e2e/generate-pattern.spec.ts`                               | ⬜  | ⬜      |
| TC-UI-506-03 | Pattern saved for another client | High     | A dress saved for client A                    | 1. Open client B's older set. 2. Choose that dress. 3. Generate and open.                                         | The page shows client B and her set, not "no set"                                                                                      | `page-request.test.ts` (applyRequest)                        | ⬜  | ⬜      |
| TC-UI-506-04 | Ease and seam arrive on the page | Medium   | Dialog open                                   | 1. Change the hem allowance to 40 mm. 2. Generate and open. 3. Open the Options tab.                              | Ease and the hem allowance are as chosen; save, then reload: the saved values stay                                                     | `generate-form.test.ts`, `e2e/generate-pattern.spec.ts`      | ⬜  | ⬜      |
| TC-UI-506-05 | Preview matches the page         | Medium   | Dialog open                                   | 1. Choose a pattern. 2. Compare the quick preview with the pattern page after opening.                            | The same pieces, drawn from the same engine                                                                                            | manual only                                                  | ⬜  | ⬜      |
| TC-UI-506-06 | Pattern with no saved version    | Medium   | A pattern never saved                         | 1. Open the dialog. 2. Look at that pattern's card.                                                               | The card is disabled and says "No saved version"; it cannot be chosen                                                                  | `generate-pattern-components.test.tsx`                       | ⬜  | ⬜      |
| TC-UI-506-07 | Empty library                    | Medium   | No patterns                                   | 1. Open the dialog.                                                                                               | An empty state with "New pattern" for this client; Generate and open is disabled                                                       | `e2e/generate-pattern.spec.ts`                               | ⬜  | ⬜      |
| TC-UI-506-08 | Wrong or foreign set in the URL  | High     | A pattern                                     | 1. Open `/designs/{id}/pattern?clientId={c}&setId={random uuid}`.                                                 | A notice says the measurements were not found; her newest set is used; nothing crashes                                                 | `e2e/generate-pattern.spec.ts`, `page-request.test.ts`       | ⬜  | ⬜      |
| TC-UI-506-09 | Save then refresh                | High     | Opened from a set                             | 1. Save the version. 2. Reload.                                                                                   | The page shows "saved"; `setId`, `ease` and `seam` are gone from the address                                                           | `e2e/generate-pattern.spec.ts`                               | ⬜  | ⬜      |
| TC-UI-506-10 | Same pattern already open        | Medium   | The pattern page was open earlier in this tab | 1. Generate from a client set without a full reload.                                                              | The new set is selected (the page store takes a new request over what is in memory)                                                    | `use-page-store.test.ts`                                     | ⬜  | ⬜      |
| TC-UI-506-11 | Keyboard and focus               | High     | Client page                                   | 1. Tab to the action, Enter. 2. Arrow keys choose a card. 3. Escape.                                              | The dialog opens, a card is chosen with the arrows, Escape closes and focus returns to the button                                      | `e2e/generate-pattern.spec.ts` (Escape)                      | ⬜  | ⬜      |
| TC-UI-506-12 | Phone, ar and en                 | Medium   | Phone 390px                                   | 1. Open the dialog in each language.                                                                              | No horizontal scroll; the footer buttons stay in view; layout mirrors in Arabic                                                        | `e2e/generate-pattern.spec.ts` (width check, mobile project) | ⬜  | ⬜      |

## Manual run log

| Date | Env | Tester | Result | Notes |
| ---- | --- | ------ | ------ | ----- |
