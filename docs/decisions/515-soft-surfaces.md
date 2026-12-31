# ADR-515 · 2026-12-27 · Soft surfaces

Issue: #515 · Part of M10 (ADR-410) · Builds on ADR-407 (control contrast) and ADR-031 (tokens only)

1. _(Replaced by [ADR-592](592-theme-default.md): containers have a light `border-line` edge.)_ **Containers have no outline.** `Card`, `Table` and the top bar use `border-transparent` (so forced-colors mode still shows an edge) plus `shadow-card`; dividers use `border-line`. `border-border` (3:1) stays only on controls: inputs, select trigger, checkbox, radio, switch. A unit test fails if a component other than `styles.ts` uses it.
2. **New tokens**, in the base group so the workshop theme gets them: `shadow-card-hover`, `shadow-popover` (select lists; `shadow-overlay` stays for dialogs and sheets) and `success-soft`, `warning-soft`, `danger-soft` (shared, not themed, like the order stage fills). The contrast test checks each soft fill against its text colour in both themes (4.5:1).
3. _(Replaced by [ADR-592](592-theme-default.md): white with a hairline.)_ **Secondary button is tonal** (`primary-soft` fill, no border); `dangerOutline` is a `danger-soft` fill. No variant is removed, so no caller breaks.
4. **Inputs** keep the 1px border; the focus ring gains a soft halo (`ring-focus/20`).
5. **Motion:** `Card interactive` lifts on hover, buttons press to 95%; both are off with reduced motion. Page entry and counters are out of this issue.
6. **Empty select:** `Select` takes `emptyLabel` and `emptyAction`; the open list shows them when `options` is empty. Only the order form's design select is wired in this issue; other lists get it when they need it.
7. **Web sweep:** page containers use `shadow-card`; ad-hoc outlined link-buttons became tonal; selection tiles and inner dividers use `border-line`; dashed drop areas and real input-like boxes keep `border-border`.
