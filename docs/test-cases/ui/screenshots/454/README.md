# Screenshots for #454 (Reports screen and A4 print)

Taken with Playwright (Chromium) against the dev routes `/dev/workshop/reports` and `/dev/workshop/reports/print`, which render the real screens; the API is mocked by `e2e/reports-print.spec.ts` (run with `SHOT_DIR` set). Desktop is 1280 px wide, mobile 412 px. Files are `<view>.<ar|en>.<desktop|mobile>.png`.

| View                               | Files                                                                             |
| ---------------------------------- | --------------------------------------------------------------------------------- |
| Screen with previous reports       | `form.*`                                                                          |
| Screen with a statement preview    | `preview.*`                                                                       |
| Print page (print media), per kind | `print-client_statement.*`, `print-measurement_card.*`, `print-workshop_income.*` |
| Print page with no orders/payments | `print-empty.*`                                                                   |

Compared with `Reports.desktop.png`, `Reports.mobile.png` and `ReportPrint.desktop.png`. Differences:

- **Colours are the shipped workshop tokens**, not the board's hex values.
- **Digits are Western** (copy rules); the render uses Arabic-Indic digits. Dates carry the year (a kept paper needs it); money is "3,000 ج.م".
- **Report kind cards:** three kinds, not four (team production comes with #455). Cards are radios (arrow keys); the board's layout has two columns, so the third card sits on its own row.
- **Include row:** the API's four parts (orders, payments, totals, notes) per kind. The board's "measurements" and "workshop logo and details" switches have no API field and are dropped; the header is always printed.
- **Dates:** native date inputs, shown in the browser's format; the board shows the same kind of field. Presets are the four of the board (last month, last 3 months, this year, since the first order), with a note when "since the first order" is cut to 366 days.
- **Buttons:** Preview, Send on WhatsApp, and "Print or save as PDF" (the board has no print button on this screen; the print page is reached by issuing).
- **Previous reports** show kind, client, number and how it was sent, as links to the print page.
- **Print sheet:** same structure as the board (workshop header and logo, title with period and number, client box with total, paid and remaining outlined, orders and payments tables, thank-you note and "issued from Tafsila" line). The orders table has an extra "remaining" column; the payments table shows "Order #N" and the payment note instead of the piece name. The logo is the app logo (the workshop's own logo is not stored yet).
- **Mobile:** form and previous reports stack; tables scroll sideways inside the sheet instead of overflowing the page; the print page has no frame.
- The mock's English names inside Arabic screenshots (client, workshop, piece titles) are data, not UI text.
