# Screenshots for #453 (Pricing screen)

Taken with Playwright (chromium) against the dev route `/dev/workshop/orders/<id>/pricing`, which renders the real screen in the workshop frame; the API is mocked in `apps/web/e2e/pricing.spec.ts` (run with `SHOT_DIR=<this folder>`; five cost lines at 80%, three similar pieces, one loss). Desktop is 1280 px wide, mobile a Pixel 7. Files are `<view>.<ar|en>.<desktop|mobile>.png`.

| View                                  | Files                                  |
| ------------------------------------- | -------------------------------------- |
| Full screen with similar pieces, loss | `page.*`                               |
| No similar orders, no loss            | `empty.*`                              |
| Order without a linked design         | `no-link.*` (calculator link hidden)   |
| Apply refused (ORDER_PAID_TOO_HIGH)   | `refused.*` (desktop only, toast area) |

Compared with `docs/design/workshop-canvas/renders/Pricing.desktop.png` and `.mobile.png` (Pricing is a proposal kept by ADR-410, not Merna's own design). Same structure: path and title with the two buttons, the "real cost" card with the total and the settings note, the dark margin card (slider, suggested price, profit, round button), "pieces like this you priced" and the red loss card. On a phone the cost card comes first, as in the render. Known differences:

- **Cost lines are editable inputs** (quantity, unit cost, note, remove) where the render shows read-only text with "4.0 m × 320 EGP"; each line total is on the first row.
- The margin card has a number box beside the slider (the slider ends at 200%, the box goes to 500%) and its "round" button toggles the 50 EGP rounding; the slider's fill colour is the theme accent, the card is the theme ink, not the board's `#1C1F33`.
- Extra elements: "add a cost line" list, the "start from a template" picker (only when templates exist) and the save-as-template dialog.
- Hourly rate and workshop costs are text with a link to the profile settings; they are not edited here.
- The loss card shows the newest loss-list entry (the list has no garment type) with generic advice instead of the render's outsourced-work sentence.
- Money has no thousands rounding: 7,824.6 is the exact suggestion; the render shows whole pounds.
- The sidebar is the shell's current one; on a phone the shell's top nav row is wider than the screen in these shots (a shell matter, not this screen: the page content fits). Dev overlay badges are hidden.
