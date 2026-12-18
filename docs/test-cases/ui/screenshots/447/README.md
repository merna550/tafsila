# Screenshots for #447 (Payments page, record dialog, order payment history)

Taken with Playwright (Chromium) against the dev routes `/dev/workshop/payments` and `/dev/workshop/orders/<id>`, which render the real screens in the workshop frame; the API is mocked in the script (31 payments in the month, three clients owing, one voided payment on the order). Desktop is 1280 px wide, mobile 390 px. Files are `<view>.<ar|en>.<desktop|mobile>.png`.

| View                            | Files                          |
| ------------------------------- | ------------------------------ |
| Payments with data              | `page.*`                       |
| Owed by client tab              | `outstanding.*`                |
| Payments with nothing collected | `empty.*`                      |
| Record a payment dialog         | `record-dialog.*`              |
| Order page with payment history | `order-history.*`              |
| Void a payment dialog           | `void-dialog.*` (desktop only) |

Compared with `docs/design/workshop-canvas/renders/Payments.desktop.png`, `Payments.mobile.png` and `RecordPayment.desktop.png`. Same structure: title, period switch and the record button, four cards (collected, owed, late in red, method bar), the Movements and Owed-by-client tabs, a search box and the table with a status pill. Known differences:

- **Colours are the shipped tokens**, not the board's: the primary is the app's own, the late card uses `late-soft` / `late-ink`, status pills are bordered badges (deposit info, partial warning, paid success) instead of soft filled pills.
- **Period labels** are "This month / 3 months / This year" (the render shows the month name and the year number); the year is the calendar year to date (ADR-447).
- **Card numbers** show "EGP 48,200 / 48,200 ج.م" with Western digits, as the copy rules say; the render uses Arabic-Indic digits and a different currency position. The owed card says "by 11 clients" (the summary API returns clients, the render says orders).
- **The method bar** uses five token colours (cash, InstaPay, wallet, bank, other); the render has three navy/indigo tones. The legend lists only methods with a share.
- **Late card** has a "see who owes" link that opens the Owed-by-client tab (decision 2).
- **Record dialog:** method is a select (five methods) instead of three radio cards; "received by" is a text field (empty means the account name) instead of a select of team members, which come with #442; the date is the browser's date input; the "send a receipt" box starts unchecked (decision 6). The green "after saving: paid in full" note and the quick amounts (all remaining, half, other) match.
- **Order picker** in the dialog is a select of orders that still owe (the first 100 orders); the render's single field looks the same.
- **Mobile:** rows are cards with a label per value (the render shows a compact card list); the period switch, record button and cards stack.
- **Table:** the order cell is a link to the order, the client is bold; no client avatar.
- **Order history card** (not on a board): date and method, amount, received by, a Void button; a voided row is struck through with a "Voided" badge and its reason in `late-ink`.
- The sidebar is the shell's current one: "Payments" sits under a new "Money" section; reports and tools entries come with their issues.
- Dev overlay badges are hidden in the screenshots.
