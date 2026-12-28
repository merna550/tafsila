# Test cases — Pattern document core

| Field        | Value                                        |
| ------------ | -------------------------------------------- |
| Issue        | #548                                         |
| SRS          | FR-EDIT-01, FR-EDIT-02, FR-VAL-04, FR-VAL-07 |
| Area         | engine                                       |
| Last updated | 2026-12-28 (by PR of #548)                   |

## Test data

Design fixtures of `@tafsila/test-fixtures` in size M. There is no screen yet: `pnpm --filter @tafsila/pattern-document print <fixture> <size> [<piece> <node> <dxMm> <dyMm>]` writes two sheets in `packages/pattern-document/`: `…-direct.svg` from the engine and `…-document.svg` through a document, with one node moved when asked. A wrong piece or node name lists the ones that exist. Delete the sheets afterwards.

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID            | Title                                           | Priority | Preconditions      | Steps                                                                                                          | Expected result                                                                                                                                                                         | Automated by                        | dev | staging |
| ------------- | ----------------------------------------------- | -------- | ------------------ | -------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- | --- | ------- |
| TC-ENG-548-01 | A pattern opened and not edited prints the same | High     | none               | `print seedDress size-m`; lay the two sheets over each other                                                   | They match; the script exits 0                                                                                                                                                          | `round-trip.property.test.ts`       | ✅  | ⬜      |
| TC-ENG-548-02 | One moved node                                  | High     | none               | `print seedDress size-m bodice-front n8 20 0`                                                                  | Only the lower side corner of the front bodice moved 2 cm outwards, the cut line follows, the waist-dart notch slides 2 cm too (it is measured from that corner), the labels are inside | `adapter.test.ts` (snapshot)        | ✅  | ⬜      |
| TC-ENG-548-03 | True size on paper                              | High     | Printer or plotter | Print the document sheet of case 01 at 100% and measure the square                                             | 10 cm on both sides                                                                                                                                                                     | `pattern-document.test.ts` (export) | ⬜  | ⬜      |
| TC-ENG-548-04 | A waist node moved away from its dart           | High     | none               | `print straightKneeSkirt size-m skirt-front n1 0 40`                                                           | The script lists `DART_OFF_EDGE` in Arabic and English and exits 1                                                                                                                      | `adapter.test.ts`                   | ✅  | ⬜      |
| TC-ENG-548-05 | Arabic texts of the new checks are clear        | Medium   | none               | Read `NOTCH_OFF_EDGE`, `DART_OFF_EDGE` and `DART_APEX_OUTSIDE` in `packages/engine/src/validation/messages.ts` | A tailor understands each one                                                                                                                                                           | none (manual)                       | ⬜  | ⬜      |

## Manual run log

| Date | Env | Tester | Result | Notes |
| ---- | --- | ------ | ------ | ----- |
