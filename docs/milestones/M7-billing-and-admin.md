# M7 - Billing & admin

_Re-planned 2026-12-28 (#535, [ADR-535](../decisions/535-workshop-subscriptions.md)): workshops subscribe to plans and add-ons. The earlier version sold credits per pattern._

## Goal

A verified workshop gets 3 free patterns, each usable for any client for good. For more it subscribes to **Workshop** or **Pro**, or adds a single tool on top of **Free**, pays through Paymob (card, mobile wallet or kiosk cash reference) and gets a printable receipt. Merna sees signups, trials, subscriptions, revenue and AI cost on an admin dashboard, can grant access, and changes prices, limits and plan contents without code. Exit: the trial-to-subscription flow works in the Paymob sandbox and one live test payment succeeds (SRS §12).

**Nothing is charged, counted or locked until Merna sets the prices, the limits and a start date.** Until then every built tool stays open to everyone (ADR-456).

## Scope

In:

- screens for plans, add-ons, billing, a locked tool, a used-up trial and the admin pages (#565);
- tools, plans, add-ons and limits as data, per workshop (#563), and one entitlements API with an off switch, `ENTITLEMENTS_FROM` (#564);
- the 3 free patterns for any client; free-hand drawing free;
- checkout, the HMAC-verified idempotent callback, manual renewal every 30 days, upgrade and downgrade;
- plan chip, billing page with renewal reminder, plans page, checkout return, receipts;
- the locked-tool button: disabled, named, with a subscribe action, never hidden;
- admin: dashboard, grants, payments, prices and plan contents, shared designs (with consent) and the unsupported-feature log;
- the sandbox exit check and one live payment (Merna).

Out:

- selling credits: single pattern, 5-pack and monthly credits are dropped;
- deciding prices or limits in code or docs (Merna decides);
- billing per user and team members (post-launch, ADR-442);
- coupons and referral rewards (FR-BILL-07, priority S);
- auto-renew with card tokens, refunds through the Paymob API;
- e-mail reminders (needs an e-mail provider, M8) and Egyptian Tax Authority e-receipts (legal check at M8);
- the production project and production keys (M8, ADR-026).

## Plans and tools

The table of tools per plan, the trial rules and the rules between tools are in [ADR-535](../decisions/535-workshop-subscriptions.md) sections 1 to 3; they are not repeated here. In short:

| Plan     | Holds                                                                                                           |
| -------- | --------------------------------------------------------------------------------------------------------------- |
| Free     | clients, orders, fabric and basic management; free-hand drawing; 3 free patterns for any client                 |
| Workshop | full management; ready garments with resizing and PDF; projector; paper photo or electronic file to a pattern   |
| Pro      | everything in Workshop, editing ready patterns, AI from a photo with a monthly cap, 3D, more garments, the team |

No tool needs another: one add-on on top of Free is a valid purchase. A tool that is not built yet is shown as "soon" and cannot be bought.

## SRS IDs

FR-BILL-01..06, FR-ADM-01..04, FR-AUTH-03 (trial once per phone), FR-CHAT-06 (plan-defined quota), NFR-04 (webhook HMAC, rate limit on checkout), NFR-05 (admin sees no measurements; consent for designs), NFR-06, NFR-09 (paid step of the funnel), SRS §5 flows 3 and 4, §7, §8, §13 questions 5 and 7.

## Deliverables

- `docs/design/screens/`: subscription boards (#565); receipts and consent screens stay from #365.
- Paymob test mode and staging secrets (#366).
- `supabase/`: tools, plans, add-ons and limits (#563); `validation_failures` (#372).
- `packages/api`: client limit lifted (#562), entitlements (#564), checkout (#371), callback (#376), trial rule (#375), enforcement (#567), admin APIs (#372, #373); OpenAPI and Postman in each.
- `apps/web`: locked tool and dialog (#566), plan chip and billing page (#377), plans page and return (#380), receipts (#381), admin dashboard (#378), admin subscriptions, payments and prices (#379), consent switch and admin designs (#374).
- `docs/test-cases/ui/m7-exit.md` (#382); live payment log (#383).

## Exit criteria

#382: on staging in Paymob test mode, 3 free patterns serve several clients, the 4th is refused, a subscription allows it, it renews and expires, and nothing saved is lost; a replayed callback changes nothing; the same journey is green on CI with the fake gateway. #383: one live payment is recorded once with its add-on and receipt, then refunded.

## Dependencies

- Built already and reused: billing tables and private writers (#367), `PaymentGateway` with the Paymob and fake adapters (#368), consent and admin design views (#369), the trial grant (#370), screens for receipts and consent (#365).
- From other milestones: phone verification (M1), the save path `appendPatternVersion` (M3), `ai_usage` and the chat quota (M6), the workshop shell and plan limits (M10).
- The pattern editor (#548 to #559) and M7 do not block each other.
- Everything except #382 (staging) and #383 builds and tests with the **fake gateway**.

## Decisions

- [ADR-535](../decisions/535-workshop-subscriptions.md): plans, add-ons, the trial, the off switch, the API contract.
- [ADR-365](../decisions/365-m7-scope.md), the parts that stay: only database functions write billing rows; the callback is the only path that activates a purchase (HMAC, amount check, unique transaction id); manual renewal; test mode on staging; no card data; refunds in the Paymob dashboard; payment receipts, not tax invoices; designs seen only with consent.
- [ADR-456](../decisions/456-workshop-features-free-for-now.md): nothing is limited before Merna decides.

**Open, needs Merna:** prices, limit values and the start date (#567); the live test payment, which needs a live Paymob merchant account and real money (#383, ADR-022, ADR-026).

## Merna's tasks

- **Approve the boards** of #565: the subscription screens wait for them.
- **Open the Paymob account in test mode** and set the staging secrets and callback URL (#366).
- **Decide prices, limits and the start date** (step 7 below), then type prices and limits in the admin page (#379).
- Review the Arabic texts of the plans page, billing and receipts (#377, #380, #381).
- Run the sandbox exit check on staging (#382).
- **Answer the live-payment question** on #383.

## Risks

- **The free trial covers a lot:** one dress, one skirt and one blouse can serve every client for free. #372 measures clients per trial pattern; the rule can change before the start date.
- **Workshops lose access they have today:** nothing is enforced before #567 and Merna's date, and older patterns are never locked.
- **Pro is thin until the editor ships:** "soon" tools cannot be bought.
- **Payment security:** a forged or replayed callback could open a plan. Only the HMAC-checked callback activates, the amount is compared with the stored payment, the transaction id is unique, and the return URL activates nothing.
- **Double use of the trial:** `consume_credit` locks the user and counts a design once; pgTAP tests it.
- **Card data:** Paymob's hosted checkout handles cards; only the parsed event is stored; logs and Sentry keep no bodies.
- **Legal (Egypt):** receipts are payment receipts; ETA e-receipts, terms of sale and the refund policy go with the M8 legal pages. The live account needs a legal entity.
- **Previews share the staging database:** a payment made on a preview is recorded by the staging callback, which is correct because the rows are shared.

## Issues

Verdict of #535 on the old issues: **10 rescoped**, **4 kept**, **5 already closed**, none closed by the re-plan; **6 new**.

| Issue | Title                                                                               | Verdict                        |
| ----- | ----------------------------------------------------------------------------------- | ------------------------------ |
| #365  | M7 screen designs in docs/design/screens                                            | closed; credit screens go #565 |
| #366  | Merna: Paymob account in test mode and staging secrets                              | kept                           |
| #367  | Billing tables: products, credit ledger, subscriptions, payments                    | closed; extended by #563       |
| #368  | PaymentGateway port with a Paymob adapter and a fake adapter                        | closed                         |
| #369  | Design-sharing consent and admin views of shared designs and unsupported features   | closed                         |
| #370  | Credits balance API and the free trial grant                                        | closed; the read goes to #564  |
| #371  | Checkout: pay for a plan or an add-on                                               | rescoped                       |
| #372  | Admin dashboard API: signups, trials, subscriptions, revenue, AI cost               | rescoped                       |
| #373  | Admin API: grant a plan, an add-on or trial patterns; prices and plan contents      | rescoped                       |
| #374  | Settings consent switch and admin pages for shared designs and unsupported features | kept                           |
| #375  | Use one of the 3 free patterns when a new design is saved                           | rescoped                       |
| #376  | Paymob callback: verify, record once, activate or renew a subscription              | rescoped                       |
| #377  | Plan chip and billing page with renewal reminder                                    | rescoped                       |
| #378  | Admin dashboard page                                                                | rescoped                       |
| #379  | Admin pages: subscriptions, payments, plans and prices                              | rescoped                       |
| #380  | Plans and add-ons page, and checkout return page                                    | rescoped                       |
| #381  | Payment receipts page                                                               | kept                           |
| #382  | M7 exit check: trial to subscription in the Paymob sandbox                          | rescoped                       |
| #383  | Merna: one live Paymob test payment                                                 | kept, `needs:decision`         |
| #562  | Lift the 10-client limit until limits are decided                                   | new                            |
| #563  | Tables for tools, plans, add-ons and limits, per workshop                           | new                            |
| #564  | Entitlements API with a start date and the trial balance; stop credit sales         | new                            |
| #565  | Screens: plans, add-ons, billing page, locked tool, trial used up, admin plans      | new                            |
| #566  | Locked-tool button, "free patterns used up" dialog and entitlements hook            | new                            |
| #567  | Enforce tools and limits in the services                                            | new, `needs:decision`          |

## Order of building

| Step | Issues                                                  | Note                                           |
| ---- | ------------------------------------------------------- | ---------------------------------------------- |
| 1    | #535                                                    | documents and issue changes                    |
| 2    | #562, #563, #565                                        | side by side; #374 can go any time             |
| 3    | #564                                                    | after #563                                     |
| 4    | #566, #371, #372, #373                                  | #371 uses the fake gateway                     |
| 5    | #376, #377, #378, #379                                  | after their API or boards                      |
| 6    | #380, then #381                                         | the plans page stays hidden until prices exist |
| 7    | **Merna decides the prices, limits and the start date** | nothing is locked before this                  |
| 8    | #375, then #567                                         | still off until the start date is set          |
| 9    | #382                                                    | needs #366 (Merna's test-mode keys)            |
| 10   | #383                                                    | needs Merna's live-payment decision            |

If time runs short, #374 and #378 (P2) are cut first; #381 (FR-BILL-06, priority S) next.
