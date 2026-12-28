# ADR-535 · 2026-12-28 · Workshops subscribe to plans and add-ons; credits stay only as the counter of the free trial

**Context:** ADR-365 sold credits: one per new design, in single, pack and monthly products. Since then the product became a set of tools for a workshop (M10, the pattern editor #540), and Merna decided (#535): billing is **per workshop**, three plans plus add-ons, free-hand drawing is free, and the 3 free patterns work for **any client**. She approved [plan v3](../plans/535-m7-replan.md) on 2026-12-28. Prices, limits and the start date are **not decided**.

**This decision enables no price, charge or limit.** Everything built stays open until Merna sets a start date (ADR-456).

## Decision

### 1. What each plan includes

| Tool (code)                                                                                | State today          | Free                | Workshop            | Pro              | Add-on on top of Free |
| ------------------------------------------------------------------------------------------ | -------------------- | ------------------- | ------------------- | ---------------- | --------------------- |
| Clients, measurements, orders, fabric, opening saved patterns (shared base)                | built                | yes                 | yes                 | yes              | not needed            |
| Workshop management: payments, reports, messages (`workshop_management`)                   | built                | basic, limits later | full                | full             | no                    |
| Free-hand drawing in the editor, save and print (`pattern_drawing`)                        | soon, #540           | yes                 | yes                 | yes              | not needed            |
| Ready garments: dress, skirt, blouse, options, resize to a client, PDF (`pattern_library`) | built                | 3 trial patterns    | yes                 | yes              | yes                   |
| Projector and drawing on fabric (`fabric_projection`)                                      | built                | trial patterns only | yes                 | yes              | yes                   |
| Paper photo, scan or electronic file to a pattern and PDF (`paper_conversion`)             | soon, #540           | no                  | yes                 | yes              | yes                   |
| Editing a ready pattern in the editor (`pattern_editing`)                                  | soon, #540           | trial patterns only | trial patterns only | yes              | yes                   |
| Garment photo and chat with AI (`photo_to_pattern`)                                        | built, provider #347 | trial patterns only | trial patterns only | yes, monthly cap | yes                   |
| 3D mannequin (`mannequin_3d`)                                                              | soon, #262           | no                  | no                  | yes              | yes                   |
| Garments beyond the ready ones, professional entry (`garment_engine`)                      | soon                 | no                  | no                  | yes              | yes                   |
| Team members                                                                               | after launch, #442   | no                  | no                  | yes              | no                    |

- A "soon" tool is shown and can never be bought. Which plan holds a tool is data, so it changes without code.
- "Trial patterns only" under Workshop: unused trial patterns stay with the workshop after it subscribes.
- Extra AI quota is a separate add-on.

In the editor the document's `origin.kind` (ADR-541) decides, not the button:

| `origin.kind`                                     | Tool needed                                                |
| ------------------------------------------------- | ---------------------------------------------------------- |
| `blank`, no photo reference                       | `pattern_drawing` (free)                                   |
| `blank` with a photo reference, `photo`, `import` | `paper_conversion`, including tracing, corrections, export |
| `engine`                                          | `pattern_editing`, or a trial pattern                      |

Resizing a drawing to client measurements (#558) or grading it (#559) needs `pattern_editing`, whatever its origin.

### 2. The 3 free patterns

1. 3 patterns, once per phone number, after phone verification. They never expire; the grant of ADR-370 does not change.
2. One trial pattern is one design, used when version 1 is saved, in the same transaction.
3. After that the design is open for good: any client, any size, options, corrections, chat within the chat limit, editor, PDF and projector.
4. A 4th design, or resizing or editing a design outside the 3, needs a plan or an add-on.
5. Deleting a design does not give the trial pattern back.
6. A plan or add-on that covers the action is used first; the trial patterns stay for later.
7. When a plan ends, patterns made with it open, print and export as before. A new version needs the plan again, or uses a trial pattern if one is left; the screen says so before saving.
8. A photo analysis needs a covered design or at least one trial pattern left, and does not use it.
9. Paper conversion is never part of the trial. Free-hand drawings never use a trial pattern.
10. Designs with a version saved before the start date are never counted or locked.

### 3. Rules between tools

1. No tool needs another tool: one add-on on top of Free is a valid purchase.
2. A link to a tool the workshop lacks is a disabled button with the tool's name and a subscribe action, never hidden.
3. Access = plan tools (or Free) + active add-ons + trial designs. Limits = plan limit + add-on amounts; unlimited wins.
4. When a plan ends or is lowered, nothing is deleted.
5. Renewal is manual, 30 days per item. An upgrade starts at once and unused days are converted by price ratio; a downgrade starts at the period end. One active plan, any number of different add-ons.

### 4. Contract for the build issues

- **Off switch:** `ENTITLEMENTS_FROM`, a start date in `packages/config/env.ts`; empty (the default) or in the future means every built tool is open, no limit applies and nothing is used up.
- `GET /api/me/entitlements` (#564) returns `{ enforced, plan, tools: [{ code, access: none|trial|basic|full, status: available|coming_soon, source: plan|addon|trial|null, endsAt }], limits, usage, trial: { granted, left } | null }`. `trial` is null until the phone is verified. It replaces `GET /api/me/credits`.
- Refusals: 403 `TRIAL_USED_UP` (#375) and 403 `TOOL_NOT_IN_PLAN` with the tool code (#567).
- Limit keys: `clients`, `ai_analyses_per_month`, `chat_per_design`, `team_members`. Null means unlimited; no row means not decided and not enforced. The AI month is the UTC month, the clock of the daily AI caps (ADR-339).
- `products.kind` is `plan`, `tool_addon` or `quota_addon`; an empty price means "not decided" and cannot be bought (#563).
- `credit_ledger` keeps its shape and becomes the trial counter only: `trial` and `admin` grants, `pattern` debits.

### 5. What it replaces

- ADR-365 point 1 (now the trial only), point 2 (packs and plan credits), point 6 (plan limits) and the one-product rule of point 5. The rest stays: database-only writes, the trial grant, Paymob, the fake gateway, refunds, receipts and admin consent.
- ADR-370 points 4 (default limits) and 6 (the late grant now happens on the entitlements read). Points 1 to 3 stay.
- ADR-456 stays: nothing is enforced before Merna decides.

**Reason:** A workshop pays for the tools it uses, not per pattern, and one data table of tools per plan lets Merna move a tool without code. Reusing the ledger for the trial keeps one tested counter. One start date is both the off switch and the line that protects older patterns.

**Known effect:** a design keeps its garment type but its options can change freely, so one dress, one skirt and one blouse can serve every client for free. #372 counts the clients per trial pattern, and the rule can be tightened before the start date.

**Alternatives:**

- Keep credits beside plans (two things to explain and to count).
- Bill per user (team members come after launch, ADR-442).
- Three uses in total, one client each (not what Merna answered).
- Hide tools the workshop lacks (it would never learn they exist).
- An on/off flag instead of a date (does not say which older patterns are protected).

**Open, needs Merna:** prices, limit values and the start date (`needs:decision` on #567); the live payment (#383). A competitor price reference (mpattern) could not be fetched.
