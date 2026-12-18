# Screenshots for #448 (Workshop home)

Taken with Playwright (chromium) against the dev route `/dev/workshop/home`, which renders the real screen in the workshop frame; the API is mocked in the script (full numbers like the render, and an empty workshop). Desktop is 1280 px wide, mobile 390 px. Files are `<view>.<ar|en>.<desktop|mobile>.png`.

| View                              | Files                    |
| --------------------------------- | ------------------------ |
| Home with data                    | `home.*`                 |
| New workshop (empty states)       | `empty.*`                |
| WhatsApp reminder from a late row | `late-reminder-dialog.*` |

Compared with `docs/design/workshop-canvas/renders/Home.desktop.png` and `Home.mobile.png`. Known differences:

- The sidebar is the shell's current one: no payments, reports, team or tools entries yet, and a "Fabric stock" and "My designs" entry the render does not have. The "3 new" badge on orders is not built.
- The greeting has no name ("Good evening", from the visitor's clock) because the session only carries the initial; the render says "Good morning, Merna".
- "All payments" link on the late card and the link under "owed" are left out: the payments page comes with #447, so there is no dead link. The "open the board" link goes to `/orders`.
- The cards are a little plainer: the number is the shared `StatTile` size (2xl), not the render's larger display size; the change line is text ("Up 12% on last month") with no arrow or green colour.
- The chart is built from plain elements and tokens: this month in the brand colour, the others in the soft brand colour; each bar has its value in thousands of EGP, and a text alternative plus a hidden table carry the numbers. The mobile chart keeps six bars at 390 px instead of cropping.
- The late card is a list, not a table: on desktop one row (client, piece, amount, days late, reminder); under 640 px the piece moves under the client and the button goes below. The reminder label is the existing "Remind about payment".
- Appointment tags use the appointment kind (Measuring, Fitting, Delivery) with the stage colour of the order; times are Cairo time, 24 hour.
- A new workshop also shows a first-order hint with a "New order" button above the cards (not in the render).
- Dev overlay badges are hidden in the screenshots.
