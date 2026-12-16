# Screenshots for #434 (WhatsApp send dialog)

Taken with Playwright (Chrome, deviceScaleFactor 1, Africa/Cairo) against the dev routes `/dev/workshop/orders/[id]` and `/dev/workshop/clients/[id]`, which render the real screens in the workshop frame; the API is mocked in the script. Desktop is 1280 px wide, mobile 390 px. Files are `<view>.<ar|en>.<desktop|mobile>.png`.

| View                                           | Files               |
| ---------------------------------------------- | ------------------- |
| Dialog, stage update (order page)              | `dialog.*`          |
| Dialog, payment reminder                       | `dialog-reminder.*` |
| Dialog, client without a phone (desktop only)  | `dialog-no-phone.*` |
| Client page with the "WhatsApp message" button | `client.*`          |

Compared with `docs/design/workshop-canvas/renders/WhatsApp.desktop.png`: same structure (title and phone, type pills, editable text, preview bubble beside it, open and copy buttons, help line). Known differences: no "attach a photo of the stage" checkbox and no photo placeholder in the preview (a `wa.me` link cannot carry a file, ADR-410 point 6); no "send PDF report" type (it belongs to the reports issue); the footer buttons sit at the end edge (the shared `Dialog` footer) instead of the start; the phone is under the title as a separate line; the preview bubble is tinted with the `order-ready` tokens, not WhatsApp's own green.
