# Test cases — Entrance, count-up and loading skeletons

| Field        | Value                       |
| ------------ | --------------------------- |
| Issue        | #521                        |
| SRS          | NFR-14                      |
| Area         | ui                          |
| Last updated | 2026-12-27 (by PR for #521) |

## Test data

A workshop with orders in several stages and a client with measurements. Use DevTools network throttling for the loading cases.

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID           | Title                     | Priority | Preconditions     | Steps                                | Expected result                                                                | Automated by                                 | dev | staging |
| ------------ | ------------------------- | -------- | ----------------- | ------------------------------------ | ------------------------------------------------------------------------------ | -------------------------------------------- | --- | ------- |
| TC-UI-521-01 | Home entrance and stagger | High     | Signed in         | Open Home in Arabic                  | Header, cards, stage bar, chart and late rows rise in one after another        | `reveal.test.tsx`, manual                    | ⬜  | ⬜      |
| TC-UI-521-02 | Numbers count up once     | High     | Orders, payments  | Open Home                            | Money and counts run from 0 to the same value as before; no repeat on rerender | `use-count-up.test.ts`, `stat-tile.test.tsx` | ⬜  | ⬜      |
| TC-UI-521-03 | Stage bars grow           | Medium   | Orders in stages  | Open Home in Arabic, then English    | Bars grow from the right in Arabic and from the left in English                | manual                                       | ⬜  | ⬜      |
| TC-UI-521-04 | Skeleton matches screen   | High     | Throttled network | Open Orders, a client, Home, Designs | Board, profile, cards and cards skeletons; the board has six columns           | `skeleton.test.tsx`, `e2e/reveal.spec.ts`    | ⬜  | ⬜      |
| TC-UI-521-05 | Reduced motion            | High     | OS reduce motion  | Open Home and Orders                 | Everything final at once; skeleton does not shimmer                            | `e2e/reveal.spec.ts`, `use-count-up.test.ts` | ⬜  | ⬜      |
| TC-UI-521-06 | Phone width               | Medium   | 390 px            | Open Home, Orders and a client       | No horizontal page scroll and no jump while entering                           | `e2e/reveal.spec.ts` (skeleton)              | ⬜  | ⬜      |
| TC-UI-521-07 | Slow network              | Medium   | Throttled network | Open Orders                          | Skeleton to content with no layout shift                                       | manual                                       | ⬜  | ⬜      |
