# ADR-516 · 2026-12-27 · One button system

Issue: #516 · Part of M10 (ADR-410) · Builds on ADR-515 (soft surfaces); chips, row menus and tables are #519

1. **Four kinds only:** `primary`, `secondary`, `text` (renamed from `ghost`), `danger`. `dangerOutline` is removed: its triggers (delete account, delete fabric, delete size chart) are `secondary` and open a confirm dialog whose confirming button is `danger`.
2. **`ButtonLink`** renders a link with the exact classes of `Button` (shared `BUTTON_BASE_CLASSES`), via `asChild` around the router link. The hand-written recipes in 14 web files are gone.
3. **No `size` prop.** The old "big" `min-h-12 text-lg` links use the standard size; one size set.
4. **`Chip`** is added to `@tafsila/ui` (selected = `primary-soft`, `aria-pressed`); it is first used in #519.
5. **Measure-point lists** use the shared `Select` instead of a native `<select>`. Radix cannot hold an empty value, so the "choose" option that cleared a point is now the placeholder only; a point is changed by choosing another one. `Select` has no groups, so the piece name is part of each option label (it already was).

- Press (#520) is part of `BUTTON_BASE_CLASSES` and `Chip`; the primary button also lifts 1px (`motion-safe:hover:-translate-y-px`).
