# Screenshots for #452 (Client approval screen)

Taken with Playwright (chromium) against the dev route `/dev/workshop/orders/<id>/approval` with the stateful API mock of `e2e/support/approval-mock.ts`. Desktop 1280 px, mobile 390 px. Files are `<state>.<ar|en>.<desktop|mobile>.png`.

| State            | Files              | What                                                |
| ---------------- | ------------------ | --------------------------------------------------- |
| `no-link`        | `no-link.*`        | empty state with "Send the link"                    |
| `waiting`        | `waiting.*`        | link sent, not opened ("waiting for approval")      |
| `page`           | `page.*`           | timeline with sent, opened, note (text) and waiting |
| `approved`       | `approved.*`       | approved: chip, timeline, no waiting row            |
| `change-request` | `change-request.*` | change dialog with price and day changed            |
| `links-off`      | `links-off.*`      | public links switched off                           |

Compared with `docs/design/workshop-canvas/renders/ClientApproval.desktop.png` and `.mobile.png`. Same structure: title with status chip, "edit specs" and reminder buttons, the phone preview with the spec rows and the two buttons, the "order path" timeline, the "after approval" cards. Differences:

- The model photo in the phone is a placeholder box (the workshop side has no photo URL here).
- The "9 of 10 disagreements" banner is not built: no documented source for the statistic.
- The timeline rows have no sub-line for "sent" (the render shows the phone number); the dates use Cairo time with Western digits.
- "Edit specs" is a change request once approved; "new link" is an extra button; the sidebar is the shell's current one.
- Dots use design tokens (the render's indigo/purple/amber/grey are approximated by `info`, `primary`, `order-waiting`, `muted`).
- On mobile the timeline comes first and the phone below.
- Dev overlay badges are hidden.
