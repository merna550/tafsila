# ADR-447 · 2026-12-17 · Payments screen: period days, receipt kind, void rights

**Context:** #447 builds the `/payments` page and the payment history on the order (FR-WS-08, FR-WS-09, FR-WS-11). The APIs exist (#426, #438); these are the screen decisions that were open and cheap to reverse.

**Decision:**

1. The period switch maps to Cairo days sent as `from`/`to`: this month is the first of the month to today, 3 months starts on the first of the month two months back, and the year is the calendar year to date. The page never recomputes the numbers; the cards show the summary API's values for that period, and the method bar uses `methodSplitPercent`.
2. The late card has no tab filter of its own; its "see who owes" link opens the "owed by client" tab (the late clients are the ones with days late there).
3. The WhatsApp receipt is a new message kind `paymentReceipt` written from a client-side template, like the other kinds; nothing is stored but the `message` order event (kind only). The database policy that limits the event's template names gets one more name (migration `20261224130000`).
4. The receipt kind is offered only on a receipt target, so the reminder and update dialogs are unchanged.
5. The sidebar gets one "Payments" entry in a new "Money" section; reports and tools entries come with their own issues.
6. The "send a receipt on WhatsApp" box starts unchecked (the board shows it checked). It opens a second dialog, and most recorded payments need none; the choice is not remembered.
7. Voiding is offered to the workshop owner. Until the team exists (ADR-442) every signed-in user is the owner, so the button is always shown; the order page's `canVoid` prop is where the real permission goes. The API checks it again.
8. The payments query keys share one prefix (`PAYMENT_REPORTS_KEY`, in `entities/order`); recording or voiding refreshes it together with the orders, so the cards, the table, the order and its history never disagree.

**Reason:** keeps the numbers in one place (the API), keeps the receipt in the one WhatsApp dialog the app already has, and avoids a dependency from orders to payments.
