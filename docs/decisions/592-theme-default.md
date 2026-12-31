# ADR-592 · 2026-12-31 · The indigo look is the default of the whole app

Issue: #592 · Stage 2 of [ADR-407](407-workshop-brand.md) · Changes parts of [ADR-515](515-soft-surfaces.md) and [ADR-80](80-brand-tokens.md)

**Context:** Merna asked on 2026-12-31 for the clean look of her screenshots on every screen. The indigo theme lived only inside `data-brand="workshop"`, and cards had no edge.

**Decision:**

1. **One theme.** The values of the `workshop` group are now the base tokens and the group is gone. `data-brand="workshop"` has no rule left, so it is harmless where it still appears; the app no longer sets it, and `useBrandOnBody` is deleted.
2. **Alexandria on every heading** (`h1` to `h4`), from the base layer. The new `font-heading` class gives it to the app name and to key numbers (`StatTile`). Body text stays IBM Plex Sans Arabic.
3. **Containers have a light hairline** (`border-line`) with a very faint shadow, as in the screenshots. This replaces ADR-515 item 1. `border-border` is still only for controls.
4. **The secondary button is white with a hairline and ink text.** This replaces the tonal look of ADR-515 item 3. The current page in a table's pagination is filled with the primary colour.
5. **Controls keep their 3:1 border** (`border-border`), darker than the input borders in the screenshots: a field must be visible to people with low vision (ADR-407 item 5). Lightening it is one token value.
6. **Not changed:** order stage and late-payment colours, the pattern editor's own themes and `draw-*` colours, and everything the engine and the export draw.

**Reason:** one theme means one place to change and no portal that escapes the scope.

**Alternatives rejected:** keeping teal as a second theme (nothing uses it); putting the hairline inside the shadow token (it would be doubled on cards that already have a border).
