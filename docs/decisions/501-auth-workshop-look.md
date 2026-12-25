# ADR-501 · 2026-12-25 · Auth screens in the workshop look: terms text without links, shell scope excludes verify

**Context:** #501 redraws sign-in, sign-up, forgot, reset and check-email as one centred card in the workshop theme (design canvas boards SignIn, SignUp, ForgotPassword).

**Decision:**

- The footer shows the terms and privacy sentence as plain text. The legal pages do not exist yet, so a link would be dead; links come with the pages (follow-up issue).
- The shell (top bar, centred column, footer, `data-brand="workshop"` on the wrapper and on `<body>`) wraps the five screens through the route group `(screens)`. The phone-verify screen stays outside it and is not part of this issue.
- The hero, the mannequin and the sign-in/sign-up tabs are removed; a link under the card replaces the tabs. Copy stays gender-neutral (docs/design/copy.md) where the board used the feminine.
- Where users land after sign-in does not change.

**Reason:** cheap to reverse; no data, API or schema change.
