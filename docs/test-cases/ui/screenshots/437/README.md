# Screenshots for #437 (Clients list and client profile)

Taken with Playwright (chromium) against the dev routes `/dev/workshop/clients/live` (list) and `/dev/workshop/clients/<id>` (profile), which render the real screens in the workshop frame; the API is mocked in the script (six clients, four orders, two sets, two designs). Desktop is 1280 px wide, mobile 390 px. Files are `<view>.<ar|en>.<desktop|mobile>.png`.

| View                       | Files                                                                                                          |
| -------------------------- | -------------------------------------------------------------------------------------------------------------- |
| List                       | `list.*`                                                                                                       |
| Empty state of each filter | `filter-empty-open.*`, `-owes.*`, `-old.*`                                                                     |
| New client dialog          | `new-client.*`                                                                                                 |
| Profile tabs               | `profile-overview.*`, `profile-measurements.*`, `profile-orders.*`, `profile-patterns.*`, `profile-payments.*` |

Compared with `docs/design/workshop-canvas/renders/` (Clients, ClientProfile): same columns, filter chips, balance pill (amber, late colours when overdue), red last-measured, tabs and the overview cards. Known differences:

- The sidebar is the shell's current one (no payments, reports or tools yet) and the page title is "My clients" with the total in brackets; the render's "9 new this month" line is not built (the API has no such count).
- The header buttons are in a row under the name (the render has them beside it), and add "WhatsApp message", "New pattern for her", "Edit details" and "Delete client"; "Period report" is left out until #454.
- Notes on the overview are read only (the render shows an editable box); editing is in "Edit details".
- The overview has no "closest size" tile and shows the six key measurements the set card already uses; the designs card has no "library" link, it lists up to three designs.
- The table header is the shared `Table` grey, not the render's white; "last measured" says "2 weeks ago" instead of "since 2 weeks".
- Under 640 px the table becomes a list of cards (the render's mobile board only shows the first two columns and scrolls sideways).
- Dev overlay badges are hidden in the screenshots.
