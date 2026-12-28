<!-- Copy of the approved plan comment on #535 (plan v3). New issues A-F are #562-#567. -->

## Plan v3: #535 Re-plan M7 billing as workshop subscriptions (three plans plus add-ons)

**This replaces plan v1 and v2. Build from this comment only.** Basis: Merna's three decision comments above (per workshop; Free, Workshop, Pro plus add-ons; the 3 free patterns are for any client). Prices and limits are still not decided.

**Nothing here charges, deducts or locks anything.** This issue's build changes documents and GitHub issues only, no product code. No M7 issue has been changed yet; that starts after Merna approves.

### What changed from v2

| Point                        | v2                           | v3                                                                                                                |
| ---------------------------- | ---------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Free trial pattern           | one client only              | **any client, any number of times**                                                                               |
| Trial and the editor         | not covered                  | a trial pattern can also be edited in the editor, because the paid part is editing or resizing _beyond_ the trial |
| Importing an electronic file | Pro, under `pattern_editing` | **Workshop**, together with paper conversion, as Merna approved on #540                                           |
| Off switch                   | `ENTITLEMENTS_MODE`          | one start date, `ENTITLEMENTS_FROM` (empty = off). It also tells us which older patterns are never counted        |
| AI month                     | Cairo month                  | UTC month, the same clock as the daily AI caps (decision 339)                                                     |

### 1. What each plan includes

| Tool (code)                                                                                    | State today                 | Free                 | Workshop            | Pro              | Add-on on top of Free |
| ---------------------------------------------------------------------------------------------- | --------------------------- | -------------------- | ------------------- | ---------------- | --------------------- |
| Clients, measurements, orders, fabric, opening saved patterns (shared base)                    | built                       | yes                  | yes                 | yes              | not needed            |
| Workshop management: payments, reports, messages (`workshop_management`)                       | built                       | basic, limits later  | full                | full             | no                    |
| **Free-hand drawing** in the editor, save and print (`pattern_drawing`)                        | soon, #540                  | **yes**              | yes                 | yes              | not needed            |
| **Ready garments**: dress, skirt, blouse, options, resize to a client, PDF (`pattern_library`) | built                       | **3 trial patterns** | yes                 | yes              | yes                   |
| Projector and drawing on fabric (`fabric_projection`)                                          | built                       | trial patterns only  | yes                 | yes              | yes                   |
| **Paper photo, scan or electronic file to a pattern and PDF** (`paper_conversion`)             | soon, #540                  | no                   | yes                 | yes              | yes                   |
| **Editing a ready pattern** in the editor (`pattern_editing`)                                  | soon, #540                  | trial patterns only  | trial patterns only | yes              | yes                   |
| Garment photo and chat with AI (`photo_to_pattern`)                                            | built, provider open (#347) | trial patterns only  | trial patterns only | yes, monthly cap | yes                   |
| 3D mannequin (`mannequin_3d`)                                                                  | soon, #262                  | no                   | no                  | yes              | yes                   |
| Garments beyond the ready ones, professional entry (`garment_engine`)                          | soon                        | no                   | no                  | yes              | yes                   |
| Team members                                                                                   | after launch (ADR-442)      | no                   | no                  | yes              | no                    |

- "Soon" tools are shown but can never be bought. Which plan holds a tool is data, so it can change without code.
- "Trial patterns only" under Workshop means unused trial patterns stay with the workshop after it subscribes.
- Extra AI quota is a separate add-on.

**In the editor, the pattern's origin decides, not the button.** ADR-541 already stores `origin.kind`, so no new field is needed:

| `origin.kind`                                     | Tool needed                                                   |
| ------------------------------------------------- | ------------------------------------------------------------- |
| `blank`, no photo reference                       | `pattern_drawing` (free)                                      |
| `blank` with a photo reference, `photo`, `import` | `paper_conversion`, including tracing, corrections and export |
| `engine`                                          | `pattern_editing`, or a trial pattern                         |

Resizing a drawing to client measurements (#558) or grading it (#559) needs `pattern_editing`, whatever its origin.

### 2. The 3 free patterns

1. **3 patterns, once per phone number**, after phone verification. They never expire. The existing grant does not change.
2. **One trial pattern = one design.** It is used when version 1 is saved, in the same transaction.
3. **After that the design is open for good:** any client, any size, options, corrections, chat within the chat limit, editor, PDF and projector. FR-BILL-01 already says this and stays.
4. **A 4th design, or resizing or editing a design outside the 3, needs a plan or add-on.**
5. **Deleting a design does not give the trial pattern back.**
6. **A plan or add-on that covers the action is used first.** The trial patterns stay untouched and are still there when the plan ends.
7. **When a plan ends,** patterns made with it open, print and export as before. A new version of one needs the plan again, or uses a trial pattern if one is left. The screen says so before saving.
8. **AI:** a photo analysis needs a covered design or at least one trial pattern left, and does not use it.
9. **Paper conversion is never part of the trial.** Free-hand drawings never use a trial pattern.
10. **Designs with a version saved before `ENTITLEMENTS_FROM` are never counted or locked.**

**What this means for sales (please read):** a design keeps its garment type, but its options can change freely. One dress, one skirt and one blouse can therefore serve every client for free, and the Workshop plan sells more designs, paper conversion and full management. The plan follows Merna's answer; the admin dashboard (#372) will count how many clients each trial pattern serves, and the rule can be tightened before the start date is set.

### 3. Rules between tools

1. No tool needs another tool. One add-on on top of Free is a valid purchase.
2. A link to a tool the workshop lacks is a disabled button with the tool's name and a subscribe action, never hidden.
3. Access = plan tools (or Free) + active add-ons + trial designs. Limits = plan limit + add-on amounts; unlimited wins.
4. When a plan ends or is lowered, nothing is deleted.
5. Renewal is manual, 30 days per item. Upgrades start at once and unused days are converted by price ratio; downgrades start at the period end.

### 4. M7 issues to close, rescope or keep

**Close: none.** #375 changes into the trial rule. #365, #367, #368, #369 and #370 are already closed and stay closed.

**Rescope: 10.** Each loses `status:ready` and goes back to `needs-plan` (#382 has no plan and stays in `plan-review`). The old plan comments are marked as replaced.

| Issue | New title                                                                      | What changes                                                                                                                                            |
| ----- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| #371  | Checkout: pay for a plan or an add-on                                          | Plan or add-on with the upgrade rule; refuses a missing price and "soon" tools. Labelled in progress, but no branch or PR exists, so the label is reset |
| #372  | Admin dashboard API: signups, trials, subscriptions, revenue, AI cost          | Workshops per plan and add-on; trial patterns used, clients per trial pattern, trial to paid; no credit sales                                           |
| #373  | Admin API: grant a plan, an add-on or trial patterns; prices and plan contents | Grants until a date, audited; edits prices, limits and tools per plan; payments list stays                                                              |
| #375  | Use one of the 3 free patterns when a new design is saved                      | Section 2, only from `ENTITLEMENTS_FROM` on; 403 `TRIAL_USED_UP` replaces 402 `CREDITS_REQUIRED`                                                        |
| #376  | Paymob callback: verify, record once, activate or renew a subscription         | HMAC, amount check and replay safety stay; no credits are granted                                                                                       |
| #377  | Plan chip and billing page with renewal reminder                               | Chip shows the plan or "x of 3 free patterns left"; page shows plan, add-ons, end dates, usage                                                          |
| #378  | Admin dashboard page                                                           | Follows #372                                                                                                                                            |
| #379  | Admin pages: subscriptions, payments, plans and prices                         | Follows #373                                                                                                                                            |
| #380  | Plans and add-ons page, and checkout return page                               | Compare plans, choose add-ons; no "out of credits" screen; hidden until prices exist; no longer depends on #375                                         |
| #382  | M7 exit check: trial to subscription in the Paymob sandbox                     | 3 patterns for several clients, 4th refused, subscribe, allowed, renew, expire, nothing lost                                                            |

**Keep: 4.** #366 (Paymob test mode) and #374 (consent) do not change. #381 (receipts) only drops its dependency on #375. #383 (live payment) stays `needs:decision` and uses the cheapest add-on, because the 49 EGP single pattern no longer exists.

### 5. New issues to open: 6

All in milestone M7. Drafts:

**A. Lift the 10-client limit until limits are decided (ADR-456)** · S · plan sonnet, build sonnet · depends on nothing

- [ ] A workshop without a plan can add an 11th client, and an import that passes 10 succeeds.
- [ ] The limit code stays and still refuses when a limit value exists (unit test with limit 10).
- [ ] The import screen shows no "your plan allows" message when there is no limit.
- [ ] OpenAPI, Postman and test cases updated.

**B. Tables for tools, plans, add-ons and limits, per workshop** · M · plan opus, build sonnet · depends on nothing

- [ ] `products.kind` is `plan`, `tool_addon` or `quota_addon`; a null price means "not decided"; `credits` is optional. `single`, `pack5` and `hobby` are inactive.
- [ ] New tables `tools`, `product_tools` and `product_limits` are seeded from section 1; users can read them, only admin functions write.
- [ ] Subscriptions and payments belong to the workshop owner. A second active plan is refused; a plan with two different add-ons is accepted (pgTAP).
- [ ] `private.workshop_entitlements` returns plan, tools, limits, end dates and trial patterns left; another workshop reads 0 rows (pgTAP).
- [ ] Payments survive account deletion without personal data (pgTAP); today they are deleted with the profile.
- [ ] The trial grant tests of #370 still pass. The migration checks staging row counts first.

**C. Entitlements API with a start date and the trial balance; stop credit sales** · M · plan opus, build sonnet · depends on B

- [ ] `GET /api/me/entitlements` returns the shape in section 6.
- [ ] `ENTITLEMENTS_FROM` empty or in the future: every built tool is open, there are no limits and nothing is used up.
- [ ] A user verified before M7 gets the 3 trial patterns on this read, once.
- [ ] `GET /api/me/credits` is removed; `GET /api/billing/products` returns tools, limits and a nullable price.
- [ ] Unit cases of section 9 pass; OpenAPI, Postman and the credits tutorial updated.

**D. Screens: plans, add-ons, billing page, locked tool, trial used up, admin plans** · S · plan none, build haiku · depends on nothing

- [ ] Desktop and mobile boards for each screen, Arabic RTL, in the workshop look, with images in `docs/design/screens/`.
- [ ] No invented price: price places read "to be decided".
- [ ] The text says that a free pattern works for any client.
- [ ] Old credit screens are marked as replaced. Merna approves the boards.

**E. Locked-tool button, "free patterns used up" dialog and entitlements hook** · S · plan sonnet, build sonnet · depends on C, D

- [ ] A locked tool shows a disabled button with its name and a working subscribe action, usable by keyboard and screen reader.
- [ ] A "soon" tool shows "soon" and no subscribe action.
- [ ] The dialog keeps the unsaved design.
- [ ] While enforcement is off, no lock appears anywhere (component test).
- [ ] Visual snapshots in Arabic and English, desktop and mobile.

**F. Enforce tools and limits in the services** · M · plan opus, build sonnet · `needs:decision` (start date and limits) · depends on C, E, #375

- [ ] Without the tool, the API answers 403 `TOOL_NOT_IN_PLAN` with the tool code, and nothing is written.
- [ ] A trial design is accepted for a second and a third client.
- [ ] A design made before the start date is never locked.
- [ ] After a plan ends, saved patterns still open, print and export.
- [ ] A limit with no value is not enforced; the monthly AI cap counts successful analyses.
- [ ] With the start date empty, every existing API and e2e test passes unchanged.

### 6. Contract for the new issues

- `GET /api/me/entitlements` → `{ enforced, plan, tools: [{ code, access: none|trial|basic|full, status: available|coming_soon, source: plan|addon|trial|null, endsAt }], limits, usage, trial: { granted, left } | null }`. `trial` is null until the phone is verified.
- Limit keys: `clients`, `ai_analyses_per_month`, `chat_per_design`, `team_members`. Null = unlimited; no row = not decided and not enforced.
- `credit_ledger` keeps its shape and becomes the trial counter only: `trial` and `admin` grants, `pattern` debits.
- This issue itself has no migration, API or schema change.

### 7. Order of building

| Step | Issues                                              | Note                                       |
| ---- | --------------------------------------------------- | ------------------------------------------ |
| 1    | #535                                                | documents and issue changes                |
| 2    | A, B, D                                             | side by side; #374 can go any time         |
| 3    | C                                                   | after B                                    |
| 4    | E, #371, #372, #373                                 | #371 can use the fake gateway              |
| 5    | #376, #377, #378, #379                              | after their API or screens                 |
| 6    | #380, then #381                                     | plans page stays hidden until prices exist |
| 7    | **Merna decides prices, limits and the start date** | nothing is locked before this              |
| 8    | #375, then F                                        |                                            |
| 9    | #382                                                | needs #366 (Merna's test-mode keys)        |
| 10   | #383                                                | needs Merna's live-payment decision        |

The editor (#548 to #559) and M7 do not block each other.

### 8. Files for this issue's build

**Create**

- `docs/decisions/535-workshop-subscriptions.md`: sections 1 to 3 and 6. It replaces ADR-365 points 1 (now the trial only), 2 (packs and plan credits), 6 and the one-plan rule in 5, and ADR-370 points 4 and 6. ADR-370 points 1 to 3 stay. ADR-456 stays: no enforcement before Merna decides. Checked: no decision covers tool access.
- `docs/test-cases/docs/535-m7-replan.md`. Checked: no re-plan file exists.
- `docs/plans/535-m7-replan.md`: copy of this comment.

**Change**

- `docs/milestones/M7-billing-and-admin.md` (rewrite), `docs/milestones/M10-workshop-management.md` (plan references)
- `docs/SRS.md`: product summary line, FR-BILL-01 (wording only), 02, 03, 05, FR-CHAT-06, FR-ADM-01, 02 and 04, flows 3 and 4, data tables (delete the duplicate older billing rows), API list, M7 row, question 7
- `docs/decisions/365-m7-scope.md` and `370-credits-trial.md`: one "replaced in part" line each
- `docs/design/copy.md`, `docs/design/screens/README.md`, `docs/ARCHITECTURE.md`, `docs/CONTEXT_MAP.md`, `docs/WORKFLOW.md` (M7 row), `CLAUDE.md` (status)

**GitHub:** relabel first, then edit the 10 rescoped issues, #381 and #383, and open A to F. One comment on #540 links the origin table.

### 9. Reuse and tests

**Reuse**

- Trial: `private.grant_trial`; `private.consume_credit`, which already locks the user and counts a design once whatever the client; `ensureTrial`. No second counter.
- One gate: every version (save, restore, chat) already goes through `appendPatternVersion`, so #375 and F check there and in the repository transaction.
- Payments: `PaymentGateway` port, both adapters, `private.record_payment`.
- Limits: extend `ports/plan-limits.ts` and `domain/plan-limits.ts`.
- UI: `packages/ui`. The locked button composes `Button` and a link; E re-checks `packages/ui/src/index.ts` first. New tables are needed because `products` cannot hold many tools per plan.

**This issue:** `pnpm docs:check`, `pnpm quality`, `pnpm test`, and manual cases:

- TC-BILL-535-01: each of #365 to #383 has one verdict in the brief, and GitHub matches.
- TC-BILL-535-02: "credit" appears in the SRS and brief only for the trial counter or history.
- TC-BILL-535-03: no EGP amount appears as a decided price.
- TC-BILL-535-04: every tool has a state and an answer for each plan and for add-ons.
- TC-BILL-535-05: no issue with a credit-sales plan is `status:ready`.
- TC-BILL-535-06: SRS, brief and ADR agree: 3 free patterns for any client, free-hand drawing free, editing beyond the trial and paper conversion paid.

**For the new issues (inputs fixed here)**

- Trial, enforced: 3 designs → 0 left; 4th → `TRIAL_USED_UP`, no version row. Design 1 for clients 2 and 3 → still 0 left, both saved. Delete design 1 → still 0 left. Workshop active → left unchanged. Two parallel first saves of one design → one used. Start date empty → 5 designs, 3 left.
- Entitlements: Free + `photo_to_pattern` add-on → that tool, the base and the trial. AI cap 30 + add-on 20 → 50; unlimited + 20 → unlimited. Add-on ended yesterday → tool gone.
- Editor, enforced: `blank` on Free → allowed; `blank` with a photo → refused; `engine` from a trial design → allowed; `engine` from another design → refused.
- E2E with the fake gateway: 3 patterns, one used for two clients → 4th refused → subscribe → saved.

### 10. Risks

- **The free trial covers a lot** (section 2): measured in #372 and adjustable before the start date.
- **An old credit plan gets built by mistake:** labels change first. Until approval, please do not run `/deliver next` on M7.
- **Workshops lose access they have today:** nothing is enforced until F, and F needs Merna's decision.
- **Pro is thin until the editor ships:** "soon" tools cannot be bought.
- **Free drawing used to redraw a ready pattern:** accepted; it is slow manual work.

### 11. Size, labels and my defaults

Size M and `build:opus` stay. `needs-interactive` answers `no`. No `needs:decision` here: everything is reversible.

My defaults, changed by one word from Merna: a trial pattern can also be edited in the editor; electronic file import sits with paper conversion in Workshop; ready garments sit in Workshop; a deleted trial design is not given back.

**Needed from Merna:** approve this plan (label `status:ready`), knowing that each of the 3 free patterns can be resized for unlimited clients. If she meant 3 uses in total, one client each, say so and only section 2 changes. Status stays `status:plan-review`.
